import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { compressObservation, compressTranscript, extractDeferredWork, buildFactualSummary, type SessionObservationData, type DeferredItem } from "@/lib/memory-compress";
import { detectBrowsers, importCookies, toPlaywrightCookies } from "@/lib/cookie-import";
import { indexObservation, vectorSearch, isChromaAvailable } from "@/lib/memory-vector";
import { memoryEvents } from "@/lib/event-emitter";

// Strip <private>...</private> tags from text
function stripPrivate(text: string): string {
  if (!text) return text;
  return text.replace(/<private>[\s\S]*?<\/private>/gi, "").trim();
}

// POST /api/memory — unified endpoint for all hook operations
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    switch (action) {
      case "session_start":
        return handleSessionStart(body);
      case "prompt":
        return handlePrompt(body);
      case "observation":
        return handleObservation(body);
      case "summary":
        return handleSummary(body);
      case "session_end":
        return handleSessionEnd(body);
      case "instinct_create":
        return handleInstinctCreate(body);
      case "instinct_update":
        return handleInstinctUpdate(body);
      case "instinct_delete":
        return handleInstinctDelete(body);
      case "sprint_create":
        return handleSprintCreate(body);
      case "sprint_start":
        return handleSprintStart(body);
      case "sprint_complete":
        return handleSprintComplete(body);
      case "story_claim":
        return handleStoryClaim(body);
      case "story_start":
        return handleStoryStart(body);
      case "story_complete":
        return handleStoryComplete(body);
      case "story_release":
        return handleStoryRelease(body);
      case "story_lock_files":
        return handleStoryLockFiles(body);
      case "insight":
        return handleInsight(body);
      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// GET /api/memory?action=inject&project=X — context injection for SessionStart
// GET /api/memory?action=search&q=X&project=X — FTS5 search
export async function GET(req: NextRequest) {
  try {
    const action = req.nextUrl.searchParams.get("action");

    switch (action) {
      case "inject":
        return handleInject(req);
      case "search":
        return handleSearch(req);
      case "timeline":
        return handleTimeline(req);
      case "observations":
        return handleGetObservations(req);
      case "stats":
        return handleStats(req);
      case "project_settings":
        return handleGetProjectSettings(req);
      case "instincts":
        return handleGetInstincts(req);
      case "context_health":
        return handleContextHealth(req);
      case "cookies":
        return handleCookies(req);
      case "sprint":
        return handleGetSprint(req);
      case "sprints":
        return handleGetSprints(req);
      case "session_observations":
        return handleSessionObservations(req);
      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// --- POST Handlers ---

function handleSessionStart(body: { claude_session_id: string; project: string }) {
  const db = getDb();
  const { claude_session_id, project } = body;

  // Idempotent: create or return existing session
  db.prepare(`
    INSERT OR IGNORE INTO mem_sessions (claude_session_id, project)
    VALUES (?, ?)
  `).run(claude_session_id, project);

  const session = db.prepare(
    "SELECT * FROM mem_sessions WHERE claude_session_id = ?"
  ).get(claude_session_id);

  memoryEvents.emit({ type: "new_session", project, data: { claude_session_id }, timestamp: new Date().toISOString() });
  return NextResponse.json({ session });
}

function handlePrompt(body: {
  claude_session_id: string;
  project: string;
  prompt_text: string;
}) {
  const db = getDb();
  const { claude_session_id, project } = body;
  let prompt_text = stripPrivate(body.prompt_text);

  if (!prompt_text) {
    return NextResponse.json({ skipped: true, reason: "empty after privacy strip" });
  }

  // Get or create session
  db.prepare(`
    INSERT OR IGNORE INTO mem_sessions (claude_session_id, project)
    VALUES (?, ?)
  `).run(claude_session_id, project);

  const session = db.prepare(
    "SELECT id, prompt_counter FROM mem_sessions WHERE claude_session_id = ?"
  ).get(claude_session_id) as { id: number; prompt_counter: number };

  const newCounter = session.prompt_counter + 1;

  db.prepare(
    "UPDATE mem_sessions SET prompt_counter = ?, last_activity_at = datetime('now') WHERE id = ?"
  ).run(newCounter, session.id);

  db.prepare(`
    INSERT INTO mem_prompts (session_id, prompt_number, prompt_text, project)
    VALUES (?, ?, ?, ?)
  `).run(session.id, newCounter, prompt_text, project);

  memoryEvents.emit({ type: "new_prompt", project, data: { prompt_number: newCounter }, timestamp: new Date().toISOString() });
  return NextResponse.json({ prompt_number: newCounter });
}

function handleObservation(body: {
  claude_session_id: string;
  project: string;
  tool_name: string;
  prompt_number?: number;
  title?: string;
  subtitle?: string;
  narrative?: string;
  facts?: string[];
  concepts?: string[];
  type?: string;
  files_read?: string[];
  files_modified?: string[];
  raw_summary?: string;
}) {
  const db = getDb();
  const { claude_session_id, project, tool_name } = body;

  const session = db.prepare(
    "SELECT id FROM mem_sessions WHERE claude_session_id = ?"
  ).get(claude_session_id) as { id: number } | undefined;

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  db.prepare("UPDATE mem_sessions SET last_activity_at = datetime('now') WHERE id = ?")
    .run(session.id);

  const result = db.prepare(`
    INSERT INTO mem_observations (
      session_id, prompt_number, tool_name, project,
      title, subtitle, narrative, facts, concepts, type,
      files_read, files_modified, raw_summary
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    session.id,
    body.prompt_number || null,
    tool_name,
    project,
    stripPrivate(body.title || ""),
    stripPrivate(body.subtitle || ""),
    stripPrivate(body.narrative || ""),
    JSON.stringify(body.facts || []),
    JSON.stringify(body.concepts || []),
    body.type || "discovery",
    JSON.stringify(body.files_read || []),
    JSON.stringify(body.files_modified || []),
    stripPrivate(body.raw_summary || "")
  );

  const observationId = result.lastInsertRowid;

  // Async: kick off compression (fire-and-forget, don't await)
  if (body.raw_summary) {
    // Read project-specific compression model
    const projSettings = db.prepare("SELECT compression_model FROM mem_project_settings WHERE project = ?").get(project) as { compression_model: string } | undefined;
    const compressionModel = projSettings?.compression_model;

    const toolInput = body.raw_summary.split("\n---\n")[0] || "";
    const toolResponse = body.raw_summary.split("\n---\n")[1] || "";
    compressObservation(tool_name, toolInput, toolResponse, project, compressionModel)
      .then((compressed) => {
        if (compressed) {
          const db2 = getDb();
          db2.prepare(`
            UPDATE mem_observations SET
              title = ?, subtitle = ?, narrative = ?,
              facts = ?, concepts = ?, type = ?,
              files_read = ?, files_modified = ?
            WHERE id = ?
          `).run(
            compressed.title,
            compressed.subtitle,
            compressed.narrative,
            JSON.stringify(compressed.facts),
            JSON.stringify(compressed.concepts),
            compressed.type,
            JSON.stringify(compressed.files_read),
            JSON.stringify(compressed.files_modified),
            observationId
          );

          // Index in ChromaDB for vector search
          const vectorText = [
            compressed.title,
            compressed.narrative,
            ...compressed.facts,
            ...compressed.concepts,
          ].filter(Boolean).join(" ");

          indexObservation(
            Number(observationId),
            vectorText,
            { project, type: compressed.type, tool_name, created_at: new Date().toISOString() }
          ).catch(() => {});
        }
      })
      .catch(() => {
        // Compression is best-effort — don't fail the observation
      });
  }

  memoryEvents.emit({ type: "new_observation", project, data: { id: Number(observationId), tool_name, title: body.title || tool_name }, timestamp: new Date().toISOString() });
  return NextResponse.json({ observation_id: observationId });
}

async function handleSummary(body: {
  claude_session_id: string;
  project: string;
  request?: string;
  transcript?: string;
  observations_data?: SessionObservationData | null;
}) {
  const db = getDb();
  const { claude_session_id, project } = body;

  const session = db.prepare(
    "SELECT id FROM mem_sessions WHERE claude_session_id = ?"
  ).get(claude_session_id) as { id: number } | undefined;

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Build observation data from DB if not provided by hook
  let obsData: SessionObservationData | undefined = body.observations_data || undefined;
  if (!obsData) {
    const obs = db.prepare(`
      SELECT title, type, concepts, files_read, files_modified
      FROM mem_observations WHERE session_id = ?
    `).all(session.id) as { title: string; type: string; concepts: string; files_read: string; files_modified: string }[];

    if (obs.length > 0) {
      const allFilesRead = new Set<string>();
      const allFilesModified = new Set<string>();
      const allConcepts = new Set<string>();
      const allTypes = new Set<string>();

      for (const o of obs) {
        try { JSON.parse(o.files_read).forEach((f: string) => allFilesRead.add(f)); } catch {}
        try { JSON.parse(o.files_modified).forEach((f: string) => allFilesModified.add(f)); } catch {}
        try { JSON.parse(o.concepts).forEach((c: string) => allConcepts.add(c)); } catch {}
        if (o.type) allTypes.add(o.type);
      }

      obsData = {
        titles: obs.map((o) => o.title).filter(Boolean),
        files_read: [...allFilesRead],
        files_modified: [...allFilesModified],
        concepts: [...allConcepts],
        types: [...allTypes],
        observation_count: obs.length,
      };
    }
  }

  // Extract deferred work from prompts (deterministic)
  const prompts = db.prepare(
    "SELECT prompt_text FROM mem_prompts WHERE session_id = ? ORDER BY prompt_number"
  ).all(session.id) as { prompt_text: string }[];
  const deferred = extractDeferredWork(prompts.map((p) => p.prompt_text));

  let summaryData = {
    request: stripPrivate(body.request || ""),
    what_changed: "",
    decisions: "",
    discovered: "",
    blocked_or_incomplete: "",
    key_context: "",
    deferred_work: "",
  };
  let summarySource = "manual";

  if (body.transcript) {
    const projSettings = db.prepare("SELECT compression_model FROM mem_project_settings WHERE project = ?").get(project) as { compression_model: string } | undefined;
    const compressed = await compressTranscript(body.transcript, project, obsData, deferred, projSettings?.compression_model);
    if (compressed) {
      summaryData = compressed;
      summarySource = obsData && obsData.observation_count >= 5 ? "ai_structured" : "ai_transcript";
    }
  } else if (obsData) {
    // No transcript but have observations — build factual summary
    const factual = buildFactualSummary(obsData, deferred);
    summaryData.what_changed = factual.what_changed || "";
    summaryData.deferred_work = factual.deferred_work || "";
  }

  const result = db.prepare(`
    INSERT INTO mem_summaries (session_id, project, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work, summary_source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    session.id,
    project,
    summaryData.request,
    summaryData.what_changed,
    summaryData.decisions,
    summaryData.discovered,
    summaryData.blocked_or_incomplete,
    summaryData.key_context,
    summaryData.deferred_work,
    summarySource
  );

  memoryEvents.emit({ type: "new_summary", project, data: { request: summaryData.request, source: summarySource }, timestamp: new Date().toISOString() });
  return NextResponse.json({ summary_id: result.lastInsertRowid, source: summarySource });
}

function handleSessionEnd(body: { claude_session_id: string; reason?: string }) {
  const db = getDb();
  const { claude_session_id } = body;

  db.prepare(`
    UPDATE mem_sessions
    SET status = 'completed', completed_at = datetime('now')
    WHERE claude_session_id = ?
  `).run(claude_session_id);

  memoryEvents.emit({ type: "session_ended", project: "", data: { claude_session_id }, timestamp: new Date().toISOString() });
  return NextResponse.json({ completed: true });
}

// --- GET Handlers ---

function handleInject(req: NextRequest) {
  const db = getDb();
  const project = req.nextUrl.searchParams.get("project") || "";
  const paramLimit = req.nextUrl.searchParams.get("limit");

  // Read project-specific injection settings
  const settings = db.prepare("SELECT * FROM mem_project_settings WHERE project = ?").get(project) as {
    observation_limit: number;
    session_range: number;
    type_filters: string;
    concept_filters: string;
    include_summary: number;
    show_token_cost: number;
  } | undefined;

  const limit = paramLimit ? parseInt(paramLimit) : (settings?.observation_limit ?? 50);
  const sessionRange = settings?.session_range ?? 3;
  const typeFilters: string[] = settings ? JSON.parse(settings.type_filters) : [];
  const conceptFilters: string[] = settings ? JSON.parse(settings.concept_filters) : [];
  const includeSummary = settings?.include_summary ?? 1;

  // Build observation query with filters
  const obsConditions = ["o.project = ?"];
  const obsParams: (string | number)[] = [project];

  if (typeFilters.length > 0) {
    obsConditions.push(`o.type IN (${typeFilters.map(() => "?").join(",")})`);
    obsParams.push(...typeFilters);
  }
  if (conceptFilters.length > 0) {
    const conceptClauses = conceptFilters.map(() => "o.concepts LIKE ?");
    obsConditions.push(`(${conceptClauses.join(" OR ")})`);
    obsParams.push(...conceptFilters.map((c) => `%"${c}"%`));
  }

  obsParams.push(limit);

  const observations = db.prepare(`
    SELECT o.id, o.title, o.narrative, o.facts, o.concepts, o.type,
           o.files_read, o.files_modified, o.created_at,
           s.claude_session_id
    FROM mem_observations o
    JOIN mem_sessions s ON o.session_id = s.id
    WHERE ${obsConditions.join(" AND ")}
    ORDER BY o.created_at DESC
    LIMIT ?
  `).all(...obsParams);

  // Get session summaries if enabled
  let summaries: unknown[] = [];
  if (includeSummary) {
    summaries = db.prepare(`
      SELECT request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work,
             summary_source, created_at
      FROM mem_summaries
      WHERE project = ?
      ORDER BY created_at DESC
      LIMIT ?
    `).all(project, sessionRange);
  }

  // Token cost estimation (rough: 1 token ≈ 4 chars)
  let tokenEstimate: number | undefined;
  if (settings?.show_token_cost) {
    const obsText = JSON.stringify(observations);
    const sumText = JSON.stringify(summaries);
    tokenEstimate = Math.ceil((obsText.length + sumText.length) / 4);
  }

  return NextResponse.json({ observations, summaries, ...(tokenEstimate !== undefined && { token_estimate: tokenEstimate }) });
}

async function handleSearch(req: NextRequest) {
  const db = getDb();
  const q = req.nextUrl.searchParams.get("q") || "";
  const project = req.nextUrl.searchParams.get("project") || undefined;
  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20");

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  // FTS5 keyword search
  let ftsObservations: any[] = [];
  try {
    ftsObservations = db.prepare(`
      SELECT o.id, o.title, o.type, o.created_at, o.project
      FROM mem_observations_fts fts
      JOIN mem_observations o ON fts.rowid = o.id
      WHERE mem_observations_fts MATCH ?
      ${project ? "AND o.project = ?" : ""}
      ORDER BY rank
      LIMIT ?
    `).all(...(project ? [q, project, limit] : [q, limit]));
  } catch {
    // FTS match syntax error — fall through to vector search
  }

  let summaryResults: any[] = [];
  try {
    summaryResults = db.prepare(`
      SELECT s.id, s.request, s.what_changed, s.decisions, s.discovered, s.created_at, s.project
      FROM mem_summaries_fts fts
      JOIN mem_summaries s ON fts.rowid = s.id
      WHERE mem_summaries_fts MATCH ?
      ${project ? "AND s.project = ?" : ""}
      ORDER BY rank
      LIMIT ?
    `).all(...(project ? [q, project, limit] : [q, limit]));
  } catch {
    // FTS match syntax error
  }

  // Vector semantic search (ChromaDB)
  let vectorResults: any[] = [];
  try {
    const vr = await vectorSearch(q, project, limit);
    if (vr.length > 0) {
      const vectorIds = vr.map((r) => r.id);
      const placeholders = vectorIds.map(() => "?").join(",");
      vectorResults = db.prepare(`
        SELECT id, title, type, created_at, project FROM mem_observations
        WHERE id IN (${placeholders})
      `).all(...vectorIds);

      // Add distance scores
      vectorResults = vectorResults.map((r: any) => ({
        ...r,
        vector_score: vr.find((v) => v.id === r.id)?.distance ?? 1,
        source: "vector",
      }));
    }
  } catch {
    // ChromaDB not available — FTS only
  }

  // Merge and deduplicate results (FTS + vector)
  const seenIds = new Set<number>();
  const merged: any[] = [];

  for (const r of ftsObservations) {
    if (!seenIds.has(r.id)) {
      seenIds.add(r.id);
      merged.push({ ...r, source: "fts" });
    }
  }
  for (const r of vectorResults) {
    if (!seenIds.has(r.id)) {
      seenIds.add(r.id);
      merged.push(r);
    }
  }

  return NextResponse.json({
    observations: merged,
    summaries: summaryResults,
    search_meta: {
      fts_count: ftsObservations.length,
      vector_count: vectorResults.length,
      total: merged.length,
    },
  });
}

function handleTimeline(req: NextRequest) {
  const db = getDb();
  const observationId = parseInt(req.nextUrl.searchParams.get("id") || "0");
  const range = parseInt(req.nextUrl.searchParams.get("range") || "5");

  if (!observationId) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  // Get observations around the given ID
  const target = db.prepare("SELECT session_id, created_at FROM mem_observations WHERE id = ?")
    .get(observationId) as { session_id: number; created_at: string } | undefined;

  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const timeline = db.prepare(`
    SELECT id, title, type, tool_name, files_modified, created_at
    FROM mem_observations
    WHERE session_id = ? AND id BETWEEN ? AND ?
    ORDER BY id ASC
  `).all(target.session_id, observationId - range, observationId + range);

  return NextResponse.json({ timeline });
}

function handleGetObservations(req: NextRequest) {
  const db = getDb();
  const idsParam = req.nextUrl.searchParams.get("ids") || "";
  const ids = idsParam.split(",").map(Number).filter(Boolean);

  if (ids.length === 0) {
    return NextResponse.json({ observations: [] });
  }

  const placeholders = ids.map(() => "?").join(",");
  const observations = db.prepare(`
    SELECT * FROM mem_observations WHERE id IN (${placeholders})
  `).all(...ids);

  return NextResponse.json({ observations });
}

function handleStats(req: NextRequest) {
  const db = getDb();
  const project = req.nextUrl.searchParams.get("project");

  const totalSessions = db.prepare(
    `SELECT COUNT(*) as count FROM mem_sessions ${project ? "WHERE project = ?" : ""}`
  ).get(...(project ? [project] : [])) as { count: number };

  const totalObservations = db.prepare(
    `SELECT COUNT(*) as count FROM mem_observations ${project ? "WHERE project = ?" : ""}`
  ).get(...(project ? [project] : [])) as { count: number };

  const totalSummaries = db.prepare(
    `SELECT COUNT(*) as count FROM mem_summaries ${project ? "WHERE project = ?" : ""}`
  ).get(...(project ? [project] : [])) as { count: number };

  const typeBreakdown = db.prepare(`
    SELECT type, COUNT(*) as count FROM mem_observations
    ${project ? "WHERE project = ?" : ""}
    GROUP BY type ORDER BY count DESC
  `).all(...(project ? [project] : []));

  const recentProjects = db.prepare(`
    SELECT project, COUNT(*) as observations, MAX(created_at) as last_activity
    FROM mem_observations
    GROUP BY project ORDER BY last_activity DESC LIMIT 10
  `).all();

  return NextResponse.json({
    sessions: totalSessions.count,
    observations: totalObservations.count,
    summaries: totalSummaries.count,
    typeBreakdown,
    recentProjects,
  });
}

function handleGetProjectSettings(req: NextRequest) {
  const db = getDb();
  const project = req.nextUrl.searchParams.get("project");
  if (!project) {
    return NextResponse.json({ error: "project required" }, { status: 400 });
  }
  const settings = db.prepare("SELECT * FROM mem_project_settings WHERE project = ?").get(project);
  return NextResponse.json({ settings: settings || null });
}

// --- Instinct Handlers ---

function handleGetInstincts(req: NextRequest) {
  const db = getDb();
  const project = req.nextUrl.searchParams.get("project");
  const domain = req.nextUrl.searchParams.get("domain");

  const conditions: string[] = [];
  const params: string[] = [];
  if (project) { conditions.push("(project = ? OR is_global = 1)"); params.push(project); }
  if (domain) { conditions.push("domain = ?"); params.push(domain); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const instincts = db.prepare(`SELECT * FROM mem_instincts ${where} ORDER BY confidence DESC`).all(...params);

  const stats = {
    total: (db.prepare("SELECT COUNT(*) as c FROM mem_instincts").get() as { c: number }).c,
    enabled: (db.prepare("SELECT COUNT(*) as c FROM mem_instincts WHERE enabled = 1").get() as { c: number }).c,
    high_confidence: (db.prepare("SELECT COUNT(*) as c FROM mem_instincts WHERE confidence >= 0.7").get() as { c: number }).c,
  };

  return NextResponse.json({ instincts, stats });
}

function handleInstinctCreate(body: {
  pattern: string;
  domain: string;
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
    body.pattern,
    body.domain || "workflow",
    body.confidence ?? 0.3,
    body.project || null,
    body.is_global ? 1 : 0,
    JSON.stringify(body.source_observations ?? [])
  );

  memoryEvents.emit({ type: "new_observation", project: body.project || "", data: { type: "instinct_created", pattern: body.pattern }, timestamp: new Date().toISOString() });
  return NextResponse.json({ instinct_id: result.lastInsertRowid });
}

function handleInstinctUpdate(body: {
  id: number;
  pattern?: string;
  domain?: string;
  confidence?: number;
  enabled?: boolean;
  source_observations?: number[];
}) {
  const db = getDb();
  const sets: string[] = ["updated_at = datetime('now')"];
  const params: (string | number)[] = [];

  if (body.pattern !== undefined) { sets.push("pattern = ?"); params.push(body.pattern); }
  if (body.domain !== undefined) { sets.push("domain = ?"); params.push(body.domain); }
  if (body.confidence !== undefined) {
    sets.push("confidence = ?"); params.push(Math.max(0.1, Math.min(0.9, body.confidence)));
  }
  if (body.enabled !== undefined) { sets.push("enabled = ?"); params.push(body.enabled ? 1 : 0); }
  if (body.source_observations !== undefined) { sets.push("source_observations = ?"); params.push(JSON.stringify(body.source_observations)); }

  params.push(body.id);
  db.prepare(`UPDATE mem_instincts SET ${sets.join(", ")} WHERE id = ?`).run(...params);

  return NextResponse.json({ updated: true });
}

function handleInstinctDelete(body: { id: number }) {
  const db = getDb();
  db.prepare("DELETE FROM mem_instincts WHERE id = ?").run(body.id);
  return NextResponse.json({ deleted: true });
}

function handleContextHealth(req: NextRequest) {
  const db = getDb();
  const sessionId = req.nextUrl.searchParams.get("session_id");
  const project = req.nextUrl.searchParams.get("project");

  if (!sessionId) {
    return NextResponse.json({ error: "session_id required" }, { status: 400 });
  }

  const session = db.prepare(
    "SELECT * FROM mem_sessions WHERE claude_session_id = ?"
  ).get(sessionId) as { id: number; prompt_counter: number; project: string; created_at: string } | undefined;

  if (!session) {
    return NextResponse.json({ status: "HEALTHY", depth: 0, observations: 0 });
  }

  const obsCount = (db.prepare(
    "SELECT COUNT(*) as c FROM mem_observations WHERE session_id = ?"
  ).get(session.id) as { c: number }).c;

  const depth = session.prompt_counter;
  let status: string;
  if (depth < 30) status = "HEALTHY";
  else if (depth < 50) status = "WARMING";
  else if (depth < 70) status = "HOT";
  else status = "CRITICAL";

  // Get files being modified in this session
  const recentFiles = db.prepare(`
    SELECT files_modified FROM mem_observations
    WHERE session_id = ? AND files_modified != '[]'
    ORDER BY created_at DESC LIMIT 20
  `).all(session.id) as { files_modified: string }[];

  const activeFiles = new Set<string>();
  for (const r of recentFiles) {
    try {
      for (const f of JSON.parse(r.files_modified)) activeFiles.add(f);
    } catch {}
  }

  return NextResponse.json({
    status,
    depth,
    observations: obsCount,
    active_files: activeFiles.size,
    project: session.project,
    started: session.created_at,
    recommendation: status === "HEALTHY"
      ? "No action needed."
      : status === "WARMING"
        ? "Consider saving state soon. Run /endless to prepare."
        : status === "HOT"
          ? "Save state now. Run /endless and /clear after current subtask."
          : "Context critical. Run /endless immediately, then /clear.",
  });
}

function handleCookies(req: NextRequest) {
  const browser = req.nextUrl.searchParams.get("browser");
  const domain = req.nextUrl.searchParams.get("domain");

  if (!browser || !domain) {
    // Return available browsers
    const available = detectBrowsers();
    return NextResponse.json({ available_browsers: available, usage: "GET ?action=cookies&browser=chrome&domain=example.com" });
  }

  try {
    const cookies = importCookies(browser, domain);
    const playwright = toPlaywrightCookies(cookies);
    return NextResponse.json({ count: cookies.length, cookies: playwright });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cookie import failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// --- Session Observations (for stop hook) ---

function handleSessionObservations(req: NextRequest) {
  const db = getDb();
  const sessionId = req.nextUrl.searchParams.get("session_id");

  if (!sessionId) {
    return NextResponse.json({ error: "session_id required" }, { status: 400 });
  }

  const session = db.prepare(
    "SELECT id FROM mem_sessions WHERE claude_session_id = ?"
  ).get(sessionId) as { id: number } | undefined;

  if (!session) {
    return NextResponse.json({ observation_count: 0, titles: [], files_read: [], files_modified: [], concepts: [], types: [] });
  }

  const obs = db.prepare(`
    SELECT title, type, concepts, files_read, files_modified
    FROM mem_observations WHERE session_id = ?
  `).all(session.id) as { title: string; type: string; concepts: string; files_read: string; files_modified: string }[];

  const allFilesRead = new Set<string>();
  const allFilesModified = new Set<string>();
  const allConcepts = new Set<string>();
  const allTypes = new Set<string>();

  for (const o of obs) {
    try { JSON.parse(o.files_read).forEach((f: string) => allFilesRead.add(f)); } catch {}
    try { JSON.parse(o.files_modified).forEach((f: string) => allFilesModified.add(f)); } catch {}
    try { JSON.parse(o.concepts).forEach((c: string) => allConcepts.add(c)); } catch {}
    if (o.type) allTypes.add(o.type);
  }

  return NextResponse.json({
    observation_count: obs.length,
    titles: obs.map((o) => o.title).filter(Boolean),
    files_read: [...allFilesRead],
    files_modified: [...allFilesModified],
    concepts: [...allConcepts],
    types: [...allTypes],
  });
}

// --- Sprint Handlers ---

function handleGetSprints(req: NextRequest) {
  const db = getDb();
  const project = req.nextUrl.searchParams.get("project");
  const filter = project ? "WHERE project = ?" : "";
  const sprints = db.prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id) as total_stories,
      (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id AND status = 'done') as done_stories,
      (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id AND status IN ('claimed', 'in_progress')) as active_stories
    FROM mem_sprints s ${filter}
    ORDER BY s.created_at DESC
  `).all(...(project ? [project] : []));
  return NextResponse.json({ sprints });
}

function handleGetSprint(req: NextRequest) {
  const db = getDb();
  const id = parseInt(req.nextUrl.searchParams.get("id") || "0");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const sprint = db.prepare("SELECT * FROM mem_sprints WHERE id = ?").get(id);
  if (!sprint) return NextResponse.json({ error: "Sprint not found" }, { status: 404 });

  const stories = db.prepare(`
    SELECT ss.*, t.title, t.description, t.priority, t.acceptance_criteria
    FROM mem_sprint_stories ss
    JOIN tasks t ON ss.task_id = t.id
    WHERE ss.sprint_id = ?
    ORDER BY ss.status, t.priority DESC
  `).all(id);

  // Get all locked files across active stories
  const lockedFiles: Record<string, string> = {};
  for (const s of stories as any[]) {
    if (s.status === "claimed" || s.status === "in_progress") {
      try {
        for (const f of JSON.parse(s.locked_files)) {
          lockedFiles[f] = s.assigned_session || "unknown";
        }
      } catch {}
    }
  }

  return NextResponse.json({ sprint, stories, locked_files: lockedFiles });
}

function handleSprintCreate(body: { name: string; project: string; task_ids: number[] }) {
  const db = getDb();
  const result = db.prepare("INSERT INTO mem_sprints (name, project) VALUES (?, ?)").run(body.name, body.project);
  const sprintId = result.lastInsertRowid;

  const insert = db.prepare("INSERT INTO mem_sprint_stories (sprint_id, task_id) VALUES (?, ?)");
  for (const tid of body.task_ids) insert.run(sprintId, tid);

  return NextResponse.json({ sprint_id: sprintId, stories: body.task_ids.length });
}

function handleSprintStart(body: { id: number }) {
  const db = getDb();
  db.prepare("UPDATE mem_sprints SET status = 'active' WHERE id = ?").run(body.id);
  return NextResponse.json({ started: true });
}

function handleSprintComplete(body: { id: number }) {
  const db = getDb();
  db.prepare("UPDATE mem_sprints SET status = 'completed', completed_at = datetime('now') WHERE id = ?").run(body.id);
  return NextResponse.json({ completed: true });
}

function handleStoryClaim(body: { story_id: number; session_id: string; lock_files?: string[] }) {
  const db = getDb();
  const story = db.prepare("SELECT * FROM mem_sprint_stories WHERE id = ?").get(body.story_id) as any;
  if (!story) return NextResponse.json({ error: "Story not found" }, { status: 404 });
  if (story.status !== "pending") return NextResponse.json({ error: `Story already ${story.status}` }, { status: 409 });

  // Check file conflicts
  const files = body.lock_files || [];
  if (files.length > 0) {
    const active = db.prepare(`
      SELECT id, locked_files, assigned_session FROM mem_sprint_stories
      WHERE sprint_id = ? AND status IN ('claimed', 'in_progress') AND locked_files != '[]'
    `).all(story.sprint_id) as any[];

    for (const s of active) {
      const locked: string[] = JSON.parse(s.locked_files);
      const conflicts = files.filter((f: string) => locked.includes(f));
      if (conflicts.length > 0) {
        return NextResponse.json({
          error: "File conflicts",
          conflicts: conflicts.map((f: string) => ({ file: f, locked_by: s.assigned_session, story_id: s.id })),
        }, { status: 409 });
      }
    }
  }

  db.prepare(`
    UPDATE mem_sprint_stories SET assigned_session = ?, status = 'claimed', locked_files = ?, started_at = datetime('now') WHERE id = ?
  `).run(body.session_id, JSON.stringify(files), body.story_id);

  return NextResponse.json({ claimed: true });
}

function handleStoryStart(body: { story_id: number }) {
  const db = getDb();
  db.prepare("UPDATE mem_sprint_stories SET status = 'in_progress' WHERE id = ?").run(body.story_id);
  return NextResponse.json({ started: true });
}

function handleStoryComplete(body: { story_id: number }) {
  const db = getDb();
  db.prepare("UPDATE mem_sprint_stories SET status = 'done', locked_files = '[]', completed_at = datetime('now') WHERE id = ?").run(body.story_id);
  const story = db.prepare("SELECT task_id FROM mem_sprint_stories WHERE id = ?").get(body.story_id) as { task_id: number } | undefined;
  if (story) {
    db.prepare("UPDATE tasks SET status = 'done', completed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(story.task_id);
  }
  return NextResponse.json({ completed: true });
}

function handleStoryRelease(body: { story_id: number }) {
  const db = getDb();
  db.prepare("UPDATE mem_sprint_stories SET assigned_session = NULL, status = 'pending', locked_files = '[]', started_at = NULL WHERE id = ?").run(body.story_id);
  return NextResponse.json({ released: true });
}

function handleStoryLockFiles(body: { story_id: number; files: string[] }) {
  const db = getDb();
  const story = db.prepare("SELECT * FROM mem_sprint_stories WHERE id = ?").get(body.story_id) as any;
  if (!story) return NextResponse.json({ error: "Story not found" }, { status: 404 });

  const current: string[] = JSON.parse(story.locked_files);
  const newFiles = body.files.filter((f) => !current.includes(f));

  // Check conflicts for new files only
  if (newFiles.length > 0) {
    const active = db.prepare(`
      SELECT id, locked_files, assigned_session FROM mem_sprint_stories
      WHERE sprint_id = ? AND status IN ('claimed', 'in_progress') AND id != ? AND locked_files != '[]'
    `).all(story.sprint_id, body.story_id) as any[];

    for (const s of active) {
      const locked: string[] = JSON.parse(s.locked_files);
      const conflicts = newFiles.filter((f) => locked.includes(f));
      if (conflicts.length > 0) {
        return NextResponse.json({ error: "File conflicts", conflicts }, { status: 409 });
      }
    }
  }

  const merged = [...new Set([...current, ...body.files])];
  db.prepare("UPDATE mem_sprint_stories SET locked_files = ? WHERE id = ?").run(JSON.stringify(merged), body.story_id);
  return NextResponse.json({ locked: merged });
}

// --- AI Insight ---

const INSIGHT_BASE = `You're a friendly productivity coach. Use plain language. Be concise — max 2 lines per bullet. No intro text, jump straight into the sections.`;

const INSIGHT_PROMPTS: Record<string, string> = {
  stats: `${INSIGHT_BASE}

Analyzing a developer's daily Claude Code usage vitals: active time, sessions, focus score (0-100, higher=better), context switches, tool calls, estimated API cost, pending/in-progress/done tasks.

You MUST respond in EXACTLY this markdown structure:

### Today's Pulse
[2-3 bullets: snapshot of the day's vital signs. State key numbers in context — e.g., "4h active across 8 sessions" or "Focus score 72 — solid sustained attention".]

### Wins Today
[1-2 bullets: highlight what went well — tasks completed, strong focus periods, efficient cost-to-output ratio. Be specific and encouraging.]

### Tomorrow's Edge
[1-2 bullets: one concrete thing to do differently tomorrow. Start with a verb. Connect to a specific benefit. E.g., "Start with your hardest project — your focus drops after 3pm."]`,

  focus: `${INSIGHT_BASE}

Analyzing a developer's focus and context-switching patterns. "Focus score" is 0-100 (higher = fewer switches). "Switches" = project-to-project jumps. Timeline shows the sequence. "Longest focus" = biggest unbroken streak on one project.

You MUST respond in EXACTLY this markdown structure:

### Focus Profile
[2-3 bullets: characterize the focus pattern — score interpretation, switch frequency, whether it was a focused or fragmented day.]

### Flow States
[1-2 bullets: celebrate the best focus moments — longest streak, which project got deepest attention, when flow happened naturally.]

### Switch Less
[1-2 bullets: identify the costliest context switches and suggest batching. E.g., "You switched 4x between A and B — try blocking them into separate time slots."]`,

  readWrite: `${INSIGHT_BASE}

Analyzing a developer's read vs write ratio per project. "Reading" = exploring/understanding code. "Writing" = creating/editing. "Investigating" = debugging/searching. Healthy ratios depend on phase: exploration ~60-70% reading, active building ~40-50% writing.

You MUST respond in EXACTLY this markdown structure:

### Work Mode
[2-3 bullets: characterize each project's dominant mode — "Exploration day" (high read%), "Build day" (high write%), "Debug day" (high investigate%). Compare across projects.]

### Building Well
[1-2 bullets: highlight projects with healthy ratios for their phase. E.g., "Project X has strong build ratio — you've moved past exploration."]

### Phase Check
[1-2 bullets: flag projects stuck in one mode. E.g., "Project Y is 80% reading for 3 days — ready to start writing?" or "All writing, no reading — slow down and verify."]`,

  toolUsage: `${INSIGHT_BASE}

Analyzing how a developer uses Claude Code tools. Categories: Reading (file reads, glob, grep), Writing (edits, creates), Running (bash, builds, deploys), Delegating (sub-agents), Testing (browser automation), Researching (web search). Balanced baseline: ~40% reading, ~25% writing, ~20% running.

You MUST respond in EXACTLY this markdown structure:

### Workflow Shape
[2-3 bullets: describe the tool distribution pattern — "Heavy delegator" or "Hands-on builder" or "Command-heavy workflow". What does the shape reveal?]

### Power Moves
[1-2 bullets: highlight effective tool usage — good delegation, testing discipline, efficient research-to-action. E.g., "Testing after every write session shows solid discipline."]

### Try This
[1-2 bullets: suggest improvements. E.g., "High reading + low delegating — let Claude handle boilerplate exploration" or "0 tests today — add a test pass before EOD."]`,

  costByProject: `${INSIGHT_BASE}

Analyzing estimated Claude Code API costs per project. Each project has cost and API call count. High cost is fine if the project is actively being built — it's a problem with high cost + low output.

You MUST respond in EXACTLY this markdown structure:

### Spend Map
[2-3 bullets: where the money went — top projects by cost, cost-per-call efficiency, total spend in context.]

### Good Value
[1-2 bullets: highlight efficient spending — projects with low cost-per-call, high output relative to spend. E.g., "Project Y: 12 tasks done for $2.40 — most efficient project."]

### Cost Watch
[1-2 bullets: flag expensive patterns — high cost with low output, runaway API calls, spending spikes. E.g., "Project Z cost $8 with 0 tasks — stuck in a loop?"]`,

  timeByProject: `${INSIGHT_BASE}

Analyzing time distribution across a developer's projects. Time is estimated from session activity gaps. Shows "hands-on-keyboard" time with Claude, not total work time.

You MUST respond in EXACTLY this markdown structure:

### Time Split
[2-3 bullets: how time was distributed — top projects by minutes, percentage breakdown, how many projects got touched.]

### Deep Invest
[1-2 bullets: celebrate meaningful time investments — projects with 30min+ sustained attention, alignment between time and priority.]

### Rebalance
[1-2 bullets: flag allocation issues — projects getting neglected, time spread too thin, disproportionate time on low-priority work. E.g., "Project A got 5min across 3 sessions — either commit a block or defer it."]`,
};

async function handleInsight(body: { section: string; data: Record<string, unknown> }) {
  const { section, data } = body;
  const systemPrompt = INSIGHT_PROMPTS[section];
  if (!systemPrompt) {
    return NextResponse.json({ error: `Unknown section: ${section}` }, { status: 400 });
  }

  const { execFile } = require("child_process");
  const { promisify } = require("util");
  const execFileAsync = promisify(execFile);
  const CLAUDE_PATH = "/Users/chintangohil/.local/bin/claude";

  const fullPrompt = `${systemPrompt}\n\nHere's the data:\n${JSON.stringify(data, null, 2)}`;

  try {
    const { stdout } = await execFileAsync(
      CLAUDE_PATH,
      ["-p", fullPrompt, "--model", "haiku", "--output-format", "text"],
      { timeout: 60000, maxBuffer: 1024 * 1024 }
    );
    const insight = stdout.trim();
    if (!insight) {
      return NextResponse.json({ error: "No response from AI" }, { status: 500 });
    }
    return NextResponse.json({ insight });
  } catch (err) {
    console.error("[insight] Claude CLI failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "AI analysis unavailable" }, { status: 500 });
  }
}
