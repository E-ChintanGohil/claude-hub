"use server";

import { getDb, type MemSession, type MemObservation, type MemSummary, type MemProjectSettings, type MemInstinct } from "./db";
import { revalidatePath } from "next/cache";

export async function fetchMemorySessions(project?: string, limit = 20) {
  const db = getDb();
  const sessions = db.prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM mem_observations WHERE session_id = s.id) as observation_count,
      (SELECT COUNT(*) FROM mem_prompts WHERE session_id = s.id) as prompt_count
    FROM mem_sessions s
    ${project ? "WHERE s.project = ?" : ""}
    ORDER BY s.last_activity_at DESC
    LIMIT ?
  `).all(...(project ? [project, limit] : [limit])) as (MemSession & {
    observation_count: number;
    prompt_count: number;
  })[];
  return sessions;
}

export async function fetchMemoryObservations(
  filters?: { project?: string; type?: string; concept?: string; sessionId?: number },
  limit = 50
) {
  const db = getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.project) {
    conditions.push("o.project = ?");
    params.push(filters.project);
  }
  if (filters?.type) {
    conditions.push("o.type = ?");
    params.push(filters.type);
  }
  if (filters?.concept) {
    conditions.push("o.concepts LIKE ?");
    params.push(`%"${filters.concept}"%`);
  }
  if (filters?.sessionId) {
    conditions.push("o.session_id = ?");
    params.push(filters.sessionId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const observations = db.prepare(`
    SELECT o.*, s.claude_session_id
    FROM mem_observations o
    JOIN mem_sessions s ON o.session_id = s.id
    ${where}
    ORDER BY o.created_at DESC
    LIMIT ?
  `).all(...params, limit) as (MemObservation & { claude_session_id: string })[];

  return observations;
}

export async function fetchMemorySummaries(project?: string, limit = 10) {
  const db = getDb();
  const summaries = db.prepare(`
    SELECT ms.*, s.claude_session_id, s.project
    FROM mem_summaries ms
    JOIN mem_sessions s ON ms.session_id = s.id
    ${project ? "WHERE ms.project = ?" : ""}
    ORDER BY ms.created_at DESC
    LIMIT ?
  `).all(...(project ? [project, limit] : [limit])) as (MemSummary & {
    claude_session_id: string;
  })[];
  return summaries;
}

export async function fetchMemoryStats() {
  const db = getDb();

  const sessions = (db.prepare("SELECT COUNT(*) as count FROM mem_sessions").get() as { count: number }).count;
  const observations = (db.prepare("SELECT COUNT(*) as count FROM mem_observations").get() as { count: number }).count;
  const summaries = (db.prepare("SELECT COUNT(*) as count FROM mem_summaries").get() as { count: number }).count;
  const prompts = (db.prepare("SELECT COUNT(*) as count FROM mem_prompts").get() as { count: number }).count;

  const typeBreakdown = db.prepare(`
    SELECT type, COUNT(*) as count FROM mem_observations GROUP BY type ORDER BY count DESC
  `).all() as { type: string; count: number }[];

  const recentProjects = db.prepare(`
    SELECT project, COUNT(*) as observations, MAX(last_activity_at) as last_activity
    FROM mem_sessions GROUP BY project ORDER BY last_activity DESC LIMIT 10
  `).all() as { project: string; observations: number; last_activity: string }[];

  return { sessions, observations, summaries, prompts, typeBreakdown, recentProjects };
}

export async function searchMemory(query: string, project?: string) {
  const db = getDb();

  if (!query) return { observations: [], summaries: [] };

  // FTS5 search
  const obsResults = db.prepare(`
    SELECT o.id, o.title, o.type, o.created_at, o.project, o.narrative, o.facts
    FROM mem_observations_fts fts
    JOIN mem_observations o ON fts.rowid = o.id
    WHERE mem_observations_fts MATCH ?
    ${project ? "AND o.project = ?" : ""}
    ORDER BY rank
    LIMIT 20
  `).all(...(project ? [query, project] : [query])) as Partial<MemObservation>[];

  let sumResults: Partial<MemSummary>[] = [];
  try {
    sumResults = db.prepare(`
      SELECT s.id, s.request, s.what_changed, s.decisions, s.discovered, s.created_at, s.project
      FROM mem_summaries_fts fts
      JOIN mem_summaries s ON fts.rowid = s.id
      WHERE mem_summaries_fts MATCH ?
      ${project ? "AND s.project = ?" : ""}
      ORDER BY rank
      LIMIT 10
    `).all(...(project ? [query, project] : [query])) as Partial<MemSummary>[];
  } catch { /* FTS match syntax error */ }

  return { observations: obsResults, summaries: sumResults };
}

export async function deleteMemorySession(sessionId: number) {
  const db = getDb();
  db.prepare("DELETE FROM mem_observations WHERE session_id = ?").run(sessionId);
  db.prepare("DELETE FROM mem_prompts WHERE session_id = ?").run(sessionId);
  db.prepare("DELETE FROM mem_summaries WHERE session_id = ?").run(sessionId);
  db.prepare("DELETE FROM mem_sessions WHERE id = ?").run(sessionId);
  revalidatePath("/memory");
}

// --- Project Memory Settings ---

export async function fetchProjectMemorySettings(project: string): Promise<MemProjectSettings | null> {
  const db = getDb();
  const row = db.prepare("SELECT * FROM mem_project_settings WHERE project = ?").get(project) as MemProjectSettings | undefined;
  return row || null;
}

export async function saveProjectMemorySettings(
  project: string,
  settings: {
    observation_limit?: number;
    session_range?: number;
    type_filters?: string[];
    concept_filters?: string[];
    include_summary?: boolean;
    show_token_cost?: boolean;
    compression_model?: string;
  }
) {
  const db = getDb();
  db.prepare(`
    INSERT INTO mem_project_settings (project, observation_limit, session_range, type_filters, concept_filters, include_summary, show_token_cost, compression_model, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(project) DO UPDATE SET
      observation_limit = excluded.observation_limit,
      session_range = excluded.session_range,
      type_filters = excluded.type_filters,
      concept_filters = excluded.concept_filters,
      include_summary = excluded.include_summary,
      show_token_cost = excluded.show_token_cost,
      compression_model = excluded.compression_model,
      updated_at = datetime('now')
  `).run(
    project,
    settings.observation_limit ?? 50,
    settings.session_range ?? 3,
    JSON.stringify(settings.type_filters ?? []),
    JSON.stringify(settings.concept_filters ?? []),
    settings.include_summary === false ? 0 : 1,
    settings.show_token_cost ? 1 : 0,
    settings.compression_model ?? "claude-sonnet-4-20250514"
  );
  revalidatePath("/memory");
}

// --- Concept Stats ---

export async function fetchConceptStats(project?: string) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT concepts FROM mem_observations
    ${project ? "WHERE project = ?" : ""}
  `).all(...(project ? [project] : [])) as { concepts: string }[];

  const counts: Record<string, number> = {};
  for (const row of rows) {
    try {
      const concepts = JSON.parse(row.concepts) as string[];
      for (const c of concepts) {
        counts[c] = (counts[c] || 0) + 1;
      }
    } catch {
      // skip malformed
    }
  }

  return Object.entries(counts)
    .map(([concept, count]) => ({ concept, count }))
    .sort((a, b) => b.count - a.count);
}

// --- Instincts ---

export async function fetchInstincts(filters?: { project?: string; domain?: string; enabledOnly?: boolean }) {
  const db = getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.project) {
    conditions.push("(project = ? OR is_global = 1)");
    params.push(filters.project);
  }
  if (filters?.domain) {
    conditions.push("domain = ?");
    params.push(filters.domain);
  }
  if (filters?.enabledOnly) {
    conditions.push("enabled = 1");
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  return db.prepare(`
    SELECT * FROM mem_instincts ${where}
    ORDER BY confidence DESC, updated_at DESC
  `).all(...params) as MemInstinct[];
}

export async function createInstinct(data: {
  pattern: string;
  domain: MemInstinct["domain"];
  confidence?: number;
  project?: string;
  is_global?: boolean;
  source_observations?: number[];
}) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO mem_instincts (pattern, domain, confidence, project, is_global, source_observations)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    data.pattern,
    data.domain,
    data.confidence ?? 0.3,
    data.project || null,
    data.is_global ? 1 : 0,
    JSON.stringify(data.source_observations ?? [])
  );
  revalidatePath("/instincts");
  return result.lastInsertRowid;
}

export async function updateInstinct(id: number, updates: {
  pattern?: string;
  domain?: MemInstinct["domain"];
  confidence?: number;
  enabled?: boolean;
  source_observations?: number[];
}) {
  const db = getDb();
  const sets: string[] = ["updated_at = datetime('now')"];
  const params: (string | number)[] = [];

  if (updates.pattern !== undefined) { sets.push("pattern = ?"); params.push(updates.pattern); }
  if (updates.domain !== undefined) { sets.push("domain = ?"); params.push(updates.domain); }
  if (updates.confidence !== undefined) {
    const clamped = Math.max(0.1, Math.min(0.9, updates.confidence));
    sets.push("confidence = ?"); params.push(clamped);
  }
  if (updates.enabled !== undefined) { sets.push("enabled = ?"); params.push(updates.enabled ? 1 : 0); }
  if (updates.source_observations !== undefined) { sets.push("source_observations = ?"); params.push(JSON.stringify(updates.source_observations)); }

  params.push(id);
  db.prepare(`UPDATE mem_instincts SET ${sets.join(", ")} WHERE id = ?`).run(...params);
  revalidatePath("/instincts");
}

export async function reinforceInstinct(id: number, observationId?: number) {
  const db = getDb();
  const instinct = db.prepare("SELECT * FROM mem_instincts WHERE id = ?").get(id) as MemInstinct | undefined;
  if (!instinct) return;

  const newConfidence = Math.min(0.9, instinct.confidence + 0.1);
  const sources: number[] = JSON.parse(instinct.source_observations);
  if (observationId && !sources.includes(observationId)) {
    sources.push(observationId);
  }

  db.prepare(`
    UPDATE mem_instincts SET confidence = ?, source_observations = ?, updated_at = datetime('now') WHERE id = ?
  `).run(newConfidence, JSON.stringify(sources), id);
  revalidatePath("/instincts");
}

export async function weakenInstinct(id: number) {
  const db = getDb();
  const instinct = db.prepare("SELECT * FROM mem_instincts WHERE id = ?").get(id) as MemInstinct | undefined;
  if (!instinct) return;

  const newConfidence = Math.max(0.1, instinct.confidence - 0.1);
  db.prepare("UPDATE mem_instincts SET confidence = ?, updated_at = datetime('now') WHERE id = ?")
    .run(newConfidence, id);
  revalidatePath("/instincts");
}

export async function deleteInstinct(id: number) {
  const db = getDb();
  db.prepare("DELETE FROM mem_instincts WHERE id = ?").run(id);
  revalidatePath("/instincts");
}

export async function fetchInstinctStats(project?: string) {
  const db = getDb();
  const filter = project ? "WHERE project = ? OR is_global = 1" : "";
  const params = project ? [project] : [];

  const total = (db.prepare(`SELECT COUNT(*) as c FROM mem_instincts ${filter}`).get(...params) as { c: number }).c;
  const enabled = (db.prepare(`SELECT COUNT(*) as c FROM mem_instincts ${filter ? filter + " AND" : "WHERE"} enabled = 1`).get(...params) as { c: number }).c;
  const highConfidence = (db.prepare(`SELECT COUNT(*) as c FROM mem_instincts ${filter ? filter + " AND" : "WHERE"} confidence >= 0.7`).get(...params) as { c: number }).c;

  const byDomain = db.prepare(`
    SELECT domain, COUNT(*) as count, AVG(confidence) as avg_confidence
    FROM mem_instincts ${filter}
    GROUP BY domain ORDER BY count DESC
  `).all(...params) as { domain: string; count: number; avg_confidence: number }[];

  return { total, enabled, highConfidence, byDomain };
}
