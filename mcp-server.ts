#!/usr/bin/env npx tsx
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_PATH = path.join(__dirname, "db", "claude-hub.db");
const BROADCAST_URL = "http://localhost:3456/api/broadcast";

// Fire-and-forget broadcast to SSE stream
function broadcast(type: string, project: string, data: Record<string, unknown> = {}) {
  fetch(BROADCAST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, project, data }),
    signal: AbortSignal.timeout(2000),
  }).catch(() => {});
}

function getDb(): Database.Database {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'done')),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_slug TEXT,
      task_id INTEGER,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_slug);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

    -- Memory tables
    CREATE TABLE IF NOT EXISTS mem_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claude_session_id TEXT UNIQUE NOT NULL,
      project TEXT NOT NULL,
      prompt_counter INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      last_activity_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS mem_observations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      prompt_number INTEGER,
      tool_name TEXT NOT NULL,
      project TEXT NOT NULL,
      title TEXT, subtitle TEXT, narrative TEXT,
      facts TEXT DEFAULT '[]', concepts TEXT DEFAULT '[]',
      type TEXT DEFAULT 'discovery',
      files_read TEXT DEFAULT '[]', files_modified TEXT DEFAULT '[]',
      raw_summary TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES mem_sessions(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS mem_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      project TEXT NOT NULL,
      request TEXT,
      what_changed TEXT, decisions TEXT, discovered TEXT, blocked_or_incomplete TEXT, key_context TEXT, deferred_work TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES mem_sessions(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS mem_prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      prompt_number INTEGER NOT NULL,
      prompt_text TEXT NOT NULL,
      project TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES mem_sessions(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS mem_project_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project TEXT UNIQUE NOT NULL,
      observation_limit INTEGER DEFAULT 50,
      session_range INTEGER DEFAULT 3,
      type_filters TEXT DEFAULT '[]',
      concept_filters TEXT DEFAULT '[]',
      include_summary INTEGER DEFAULT 1,
      show_token_cost INTEGER DEFAULT 0,
      compression_model TEXT DEFAULT 'claude-sonnet-4-20250514',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS mem_instincts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pattern TEXT NOT NULL,
      domain TEXT NOT NULL DEFAULT 'workflow',
      confidence REAL NOT NULL DEFAULT 0.3,
      project TEXT,
      is_global INTEGER DEFAULT 0,
      source_observations TEXT DEFAULT '[]',
      enabled INTEGER DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS mem_sprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      project TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planning',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS mem_sprint_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sprint_id INTEGER NOT NULL,
      task_id INTEGER NOT NULL,
      assigned_session TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      locked_files TEXT DEFAULT '[]',
      started_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (sprint_id) REFERENCES mem_sprints(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_mem_observations_project ON mem_observations(project);
    CREATE INDEX IF NOT EXISTS idx_mem_summaries_project ON mem_summaries(project);
    CREATE INDEX IF NOT EXISTS idx_mem_instincts_project ON mem_instincts(project);
    CREATE INDEX IF NOT EXISTS idx_mem_instincts_domain ON mem_instincts(domain);
    CREATE INDEX IF NOT EXISTS idx_mem_sprints_project ON mem_sprints(project);
    CREATE INDEX IF NOT EXISTS idx_mem_sprint_stories_sprint ON mem_sprint_stories(sprint_id);

    CREATE VIRTUAL TABLE IF NOT EXISTS mem_observations_fts USING fts5(
      title, subtitle, narrative, facts, concepts, files_read, files_modified,
      content=mem_observations, content_rowid=id
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS mem_summaries_fts USING fts5(
      request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work,
      content=mem_summaries, content_rowid=id
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS mem_prompts_fts USING fts5(
      prompt_text, content=mem_prompts, content_rowid=id
    );
  `);

  // Migration: add new summary fields (v2 summary redesign)
  const sumCols = db.prepare("PRAGMA table_info(mem_summaries)").all() as { name: string }[];
  const sumColNames = sumCols.map((c) => c.name);
  if (!sumColNames.includes("what_changed")) {
    db.exec(`
      ALTER TABLE mem_summaries ADD COLUMN what_changed TEXT;
      ALTER TABLE mem_summaries ADD COLUMN decisions TEXT;
      ALTER TABLE mem_summaries ADD COLUMN discovered TEXT;
      ALTER TABLE mem_summaries ADD COLUMN blocked_or_incomplete TEXT;
      ALTER TABLE mem_summaries ADD COLUMN key_context TEXT;
      ALTER TABLE mem_summaries ADD COLUMN deferred_work TEXT;
    `);
  }

  // Drop legacy v1 columns + rebuild FTS
  if (sumColNames.includes("investigated")) {
    db.exec(`
      DROP TRIGGER IF EXISTS mem_summaries_ai;
      DROP TRIGGER IF EXISTS mem_summaries_ad;
      DROP TABLE IF EXISTS mem_summaries_fts;

      ALTER TABLE mem_summaries DROP COLUMN investigated;
      ALTER TABLE mem_summaries DROP COLUMN learned;
      ALTER TABLE mem_summaries DROP COLUMN completed;
      ALTER TABLE mem_summaries DROP COLUMN next_steps;
      ALTER TABLE mem_summaries DROP COLUMN notes;

      CREATE VIRTUAL TABLE mem_summaries_fts USING fts5(
        request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work,
        content=mem_summaries, content_rowid=id
      );
      INSERT INTO mem_summaries_fts(rowid, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work)
        SELECT id, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work FROM mem_summaries;
    `);
  }

  // Migration: add summary_source column
  if (!sumColNames.includes("summary_source")) {
    db.exec("ALTER TABLE mem_summaries ADD COLUMN summary_source TEXT DEFAULT 'manual'");
  }

  return db;
}

const db = getDb();

const server = new McpServer({
  name: "claude-hub-tasks",
  version: "1.0.0",
});

// --- task_list ---
server.tool(
  "task_list",
  "List tasks from Claude Hub. Filter by project and/or status. Returns all tasks if no filters given.",
  {
    project: z.string().optional().describe("Filter by project slug (e.g. 'whoisattop-api')"),
    status: z.enum(["pending", "in_progress", "done"]).optional().describe("Filter by status"),
  },
  async ({ project, status }) => {
    let query = "SELECT * FROM tasks";
    const conditions: string[] = [];
    const params: string[] = [];

    if (project) {
      conditions.push("project_slug = ?");
      params.push(project);
    }
    if (status) {
      conditions.push("status = ?");
      params.push(status);
    }
    if (conditions.length) query += " WHERE " + conditions.join(" AND ");
    query += " ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 END, created_at DESC";

    const tasks = db.prepare(query).all(...params);

    if ((tasks as any[]).length === 0) {
      return { content: [{ type: "text" as const, text: "No tasks found." }] };
    }

    const formatted = (tasks as any[]).map((t: any) =>
      `[${t.status}] #${t.id} | ${t.title} | project: ${t.project_slug} | priority: ${t.priority} | created: ${t.created_at}${t.description ? '\n  ' + t.description : ''}`
    ).join("\n");

    return { content: [{ type: "text" as const, text: formatted }] };
  }
);

// --- task_create ---
server.tool(
  "task_create",
  "Create a new task in Claude Hub.",
  {
    project: z.string().describe("Project slug (e.g. 'whoisattop-api', 'realestate')"),
    title: z.string().describe("Task title"),
    description: z.string().optional().describe("Task description"),
    priority: z.enum(["low", "medium", "high", "urgent"]).default("medium").describe("Task priority"),
    acceptance_criteria: z.string().optional().describe("Acceptance criteria (markdown checklist)"),
  },
  async ({ project, title, description, priority, acceptance_criteria }) => {
    const result = db.prepare(
      "INSERT INTO tasks (project_slug, title, description, priority, acceptance_criteria) VALUES (?, ?, ?, ?, ?)"
    ).run(project, title, description || "", priority, acceptance_criteria || "");

    db.prepare(
      "INSERT INTO activity_log (project_slug, task_id, action, details) VALUES (?, ?, 'created', ?)"
    ).run(project, result.lastInsertRowid, `Task created: ${title}`);

    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(result.lastInsertRowid) as any;

    broadcast("task_updated", project, { id: task.id, action: "created", title });

    return {
      content: [{
        type: "text" as const,
        text: `Task #${task.id} created:\n  Title: ${task.title}\n  Project: ${task.project_slug}\n  Priority: ${task.priority}\n  Status: ${task.status}`,
      }],
    };
  }
);

// --- task_update ---
server.tool(
  "task_update",
  "Update an existing task in Claude Hub. Change status, title, description, or priority.",
  {
    id: z.number().describe("Task ID"),
    status: z.enum(["pending", "in_progress", "done"]).optional().describe("New status"),
    title: z.string().optional().describe("New title"),
    description: z.string().optional().describe("New description"),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional().describe("New priority"),
    acceptance_criteria: z.string().optional().describe("Acceptance criteria (markdown checklist)"),
  },
  async ({ id, status, title, description, priority, acceptance_criteria }) => {
    const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    if (!existing) {
      return { content: [{ type: "text" as const, text: `Task #${id} not found.` }] };
    }

    const updates: string[] = ["updated_at = datetime('now')"];
    const params: (string | number)[] = [];

    if (title !== undefined) { updates.push("title = ?"); params.push(title); }
    if (description !== undefined) { updates.push("description = ?"); params.push(description); }
    if (priority !== undefined) { updates.push("priority = ?"); params.push(priority); }
    if (acceptance_criteria !== undefined) { updates.push("acceptance_criteria = ?"); params.push(acceptance_criteria); }
    if (status !== undefined) {
      updates.push("status = ?");
      params.push(status);
      if (status === "done") updates.push("completed_at = datetime('now')");
      else updates.push("completed_at = NULL");
    }

    params.push(id);
    db.prepare(`UPDATE tasks SET ${updates.join(", ")} WHERE id = ?`).run(...params);

    if (status && status !== existing.status) {
      db.prepare(
        "INSERT INTO activity_log (project_slug, task_id, action, details) VALUES (?, ?, 'status_changed', ?)"
      ).run(existing.project_slug, id, `${existing.status} → ${status}`);
    }

    const updated = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    broadcast("task_updated", updated.project_slug, { id, action: "updated", status: updated.status });

    return {
      content: [{
        type: "text" as const,
        text: `Task #${updated.id} updated:\n  Title: ${updated.title}\n  Project: ${updated.project_slug}\n  Priority: ${updated.priority}\n  Status: ${updated.status}`,
      }],
    };
  }
);

// --- task_delete ---
server.tool(
  "task_delete",
  "Delete a task from Claude Hub.",
  {
    id: z.number().describe("Task ID to delete"),
  },
  async ({ id }) => {
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    if (!task) {
      return { content: [{ type: "text" as const, text: `Task #${id} not found.` }] };
    }

    db.prepare(
      "INSERT INTO activity_log (project_slug, task_id, action, details) VALUES (?, NULL, 'deleted', ?)"
    ).run(task.project_slug, `Task deleted: ${task.title}`);

    db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
    broadcast("task_updated", task.project_slug, { id, action: "deleted" });

    return {
      content: [{ type: "text" as const, text: `Task #${id} "${task.title}" deleted.` }],
    };
  }
);

// --- task_stats ---
server.tool(
  "task_stats",
  "Get task statistics from Claude Hub — total counts and per-project breakdown.",
  {},
  async () => {
    const total = (db.prepare("SELECT COUNT(*) as c FROM tasks").get() as any).c;
    const pending = (db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'pending'").get() as any).c;
    const inProgress = (db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'in_progress'").get() as any).c;
    const done = (db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'done'").get() as any).c;

    const byProject = db.prepare(`
      SELECT project_slug,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done
      FROM tasks GROUP BY project_slug ORDER BY project_slug
    `).all() as any[];

    let text = `Task Stats:\n  Total: ${total} | Pending: ${pending} | In Progress: ${inProgress} | Done: ${done}\n`;
    if (byProject.length) {
      text += "\nBy Project:\n";
      for (const p of byProject) {
        text += `  ${p.project_slug}: pending=${p.pending} in_progress=${p.in_progress} done=${p.done}\n`;
      }
    }

    return { content: [{ type: "text" as const, text }] };
  }
);

// --- memory_search ---
server.tool(
  "memory_search",
  "Search across all session memory — observations, decisions, and summaries. Uses FTS5 full-text search.",
  {
    query: z.string().describe("Search query (keywords)"),
    project: z.string().optional().describe("Filter by project name"),
    concept: z.string().optional().describe("Filter by concept tag (how-it-works, why-it-exists, what-changed, problem-solution, gotcha, pattern, trade-off)"),
    limit: z.number().optional().default(20).describe("Max results"),
  },
  async ({ query, project, concept, limit }) => {
    // Ensure memory tables exist
    try { db.prepare("SELECT 1 FROM mem_observations LIMIT 1").get(); } catch {
      return { content: [{ type: "text" as const, text: "Memory system not initialized. Run claude-hub to create tables." }] };
    }

    const obsConditions = ["mem_observations_fts MATCH ?"];
    const obsParams: (string | number)[] = [query];
    if (project) { obsConditions.push("o.project = ?"); obsParams.push(project); }
    if (concept) { obsConditions.push("o.concepts LIKE ?"); obsParams.push(`%"${concept}"%`); }
    obsParams.push(limit);

    const obsResults = db.prepare(`
      SELECT o.id, o.title, o.type, o.narrative, o.facts, o.concepts, o.created_at, o.project
      FROM mem_observations_fts fts
      JOIN mem_observations o ON fts.rowid = o.id
      WHERE ${obsConditions.join(" AND ")}
      ORDER BY rank LIMIT ?
    `).all(...obsParams) as any[];

    let sumResults: any[] = [];
    try {
      sumResults = db.prepare(`
        SELECT s.id, s.request, s.what_changed, s.decisions, s.discovered, s.created_at, s.project
        FROM mem_summaries_fts fts
        JOIN mem_summaries s ON fts.rowid = s.id
        WHERE mem_summaries_fts MATCH ?
        ${project ? "AND s.project = ?" : ""}
        ORDER BY rank LIMIT ?
      `).all(...(project ? [query, project, limit] : [query, limit])) as any[];
    } catch { /* FTS match syntax error */ }

    if (obsResults.length === 0 && sumResults.length === 0) {
      return { content: [{ type: "text" as const, text: `No memory results for "${query}".` }] };
    }

    let text = `Memory search: "${query}"\n`;
    if (obsResults.length > 0) {
      text += `\n## Observations (${obsResults.length})\n`;
      for (const o of obsResults) {
        text += `- [${o.type}] ${o.title} (${o.project}, ${o.created_at})\n`;
        if (o.narrative) text += `  ${o.narrative}\n`;
      }
    }
    if (sumResults.length > 0) {
      text += `\n## Session Summaries (${sumResults.length})\n`;
      for (const s of sumResults) {
        text += `- ${s.request || "untitled"} (${s.project}, ${s.created_at})\n`;
        if (s.what_changed) text += `  Changed: ${s.what_changed}\n`;
        if (s.decisions) text += `  Decisions: ${s.decisions}\n`;
        if (s.discovered) text += `  Discovered: ${s.discovered}\n`;
      }
    }

    return { content: [{ type: "text" as const, text }] };
  }
);

// --- memory_inject ---
server.tool(
  "memory_inject",
  "Get context from previous sessions for a project. Call at session start for continuity. Respects per-project injection settings.",
  {
    project: z.string().describe("Project name"),
    limit: z.number().optional().describe("Max observations to return (overrides project setting)"),
  },
  async ({ project, limit: paramLimit }) => {
    try { db.prepare("SELECT 1 FROM mem_observations LIMIT 1").get(); } catch {
      return { content: [{ type: "text" as const, text: "No memory data yet." }] };
    }

    // Read project-specific injection config
    const settings = db.prepare("SELECT * FROM mem_project_settings WHERE project = ?").get(project) as any | undefined;
    const limit = paramLimit ?? (settings?.observation_limit ?? 50);
    const sessionRange = settings?.session_range ?? 3;
    const typeFilters: string[] = settings ? JSON.parse(settings.type_filters || "[]") : [];
    const conceptFilters: string[] = settings ? JSON.parse(settings.concept_filters || "[]") : [];
    const includeSummary = settings?.include_summary ?? 1;

    // Build observation query with filters
    const obsConditions = ["o.project = ?"];
    const obsParams: (string | number)[] = [project];
    if (typeFilters.length > 0) {
      obsConditions.push(`o.type IN (${typeFilters.map(() => "?").join(",")})`);
      obsParams.push(...typeFilters);
    }
    if (conceptFilters.length > 0) {
      const cc = conceptFilters.map(() => "o.concepts LIKE ?");
      obsConditions.push(`(${cc.join(" OR ")})`);
      obsParams.push(...conceptFilters.map((c) => `%"${c}"%`));
    }
    obsParams.push(limit);

    const observations = db.prepare(`
      SELECT o.title, o.type, o.narrative, o.facts, o.concepts, o.created_at
      FROM mem_observations o
      JOIN mem_sessions s ON o.session_id = s.id
      WHERE ${obsConditions.join(" AND ")}
      ORDER BY o.created_at DESC LIMIT ?
    `).all(...obsParams) as any[];

    let summaries: any[] = [];
    if (includeSummary) {
      summaries = db.prepare(`
        SELECT request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work,
               summary_source, created_at
        FROM mem_summaries WHERE project = ?
        ORDER BY created_at DESC LIMIT ?
      `).all(project, sessionRange) as any[];
    }

    if (observations.length === 0 && summaries.length === 0) {
      return { content: [{ type: "text" as const, text: `No prior memory for project "${project}".` }] };
    }

    let text = `## Memory Context for ${project}\n`;
    if (summaries.length > 0) {
      text += "\n### Recent Sessions\n";
      for (const s of summaries) {
        const src = s.summary_source === "ai_structured" ? " [AI]" : s.summary_source === "ai_transcript" ? " [AI-legacy]" : "";
        text += `- ${s.created_at}${src}: ${s.request || "session"}\n`;
        // v2 fields (preferred)
        if (s.what_changed) text += `  Changed: ${s.what_changed}\n`;
        if (s.decisions) text += `  Decisions: ${s.decisions}\n`;
        if (s.discovered) text += `  Discovered: ${s.discovered}\n`;
        if (s.blocked_or_incomplete) text += `  Blocked: ${s.blocked_or_incomplete}\n`;
        if (s.key_context) text += `  Context: ${s.key_context}\n`;
        if (s.deferred_work) text += `  Deferred: ${s.deferred_work}\n`;
      }
    }
    if (observations.length > 0) {
      text += `\n### Recent Observations (${observations.length})\n`;
      for (const o of observations.slice(0, 20)) {
        text += `- [${o.type}] ${o.title}\n`;
      }
    }

    if (settings?.show_token_cost) {
      const tokenEst = Math.ceil(text.length / 4);
      text += `\n_Estimated tokens: ~${tokenEst}_\n`;
    }

    return { content: [{ type: "text" as const, text }] };
  }
);

// --- memory_stats ---
server.tool(
  "memory_stats",
  "Get memory system statistics — session counts, observation counts, type breakdown.",
  {},
  async () => {
    try { db.prepare("SELECT 1 FROM mem_sessions LIMIT 1").get(); } catch {
      return { content: [{ type: "text" as const, text: "Memory system not initialized." }] };
    }

    const sessions = (db.prepare("SELECT COUNT(*) as c FROM mem_sessions").get() as any).c;
    const observations = (db.prepare("SELECT COUNT(*) as c FROM mem_observations").get() as any).c;
    const summaries = (db.prepare("SELECT COUNT(*) as c FROM mem_summaries").get() as any).c;
    const prompts = (db.prepare("SELECT COUNT(*) as c FROM mem_prompts").get() as any).c;

    const types = db.prepare(
      "SELECT type, COUNT(*) as c FROM mem_observations GROUP BY type ORDER BY c DESC"
    ).all() as any[];

    let text = `Memory Stats:\n  Sessions: ${sessions}\n  Observations: ${observations}\n  Summaries: ${summaries}\n  Prompts: ${prompts}\n`;
    if (types.length > 0) {
      text += "\nBy Type:\n";
      for (const t of types) text += `  ${t.type}: ${t.c}\n`;
    }

    return { content: [{ type: "text" as const, text }] };
  }
);

// --- instinct_status ---
server.tool(
  "instinct_status",
  "View learned instincts (behavioral patterns) for a project. Shows confidence scores, domains, and active rules.",
  {
    project: z.string().optional().describe("Filter by project name"),
    domain: z.string().optional().describe("Filter by domain (code-style, testing, git, debugging, workflow, architecture)"),
  },
  async ({ project, domain }) => {
    try { db.prepare("SELECT 1 FROM mem_instincts LIMIT 1").get(); } catch {
      return { content: [{ type: "text" as const, text: "Instinct system not initialized." }] };
    }

    const conditions: string[] = [];
    const params: string[] = [];
    if (project) { conditions.push("(project = ? OR is_global = 1)"); params.push(project); }
    if (domain) { conditions.push("domain = ?"); params.push(domain); }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const instincts = db.prepare(`
      SELECT * FROM mem_instincts ${where} ORDER BY confidence DESC
    `).all(...params) as any[];

    if (instincts.length === 0) {
      return { content: [{ type: "text" as const, text: `No instincts found${project ? ` for ${project}` : ""}.` }] };
    }

    const enabled = instincts.filter((i: any) => i.enabled);
    const highConf = instincts.filter((i: any) => i.confidence >= 0.7);

    let text = `## Instincts${project ? ` for ${project}` : ""}\n`;
    text += `Total: ${instincts.length} | Active: ${enabled.length} | High confidence: ${highConf.length}\n`;

    for (const i of instincts) {
      const bar = "█".repeat(Math.round(i.confidence * 10)) + "░".repeat(10 - Math.round(i.confidence * 10));
      const status = i.enabled ? "" : " [DISABLED]";
      const scope = i.is_global ? "global" : i.project;
      text += `\n- [${i.domain}] ${bar} ${(i.confidence * 100).toFixed(0)}%${status}\n`;
      text += `  ${i.pattern}\n`;
      text += `  Scope: ${scope}\n`;
    }

    return { content: [{ type: "text" as const, text }] };
  }
);

// --- sprint_status ---
server.tool(
  "sprint_status",
  "View active sprint status — stories, assignments, file locks, progress.",
  {
    project: z.string().optional().describe("Filter by project"),
    sprint_id: z.number().optional().describe("Specific sprint ID"),
  },
  async ({ project, sprint_id }) => {
    try { db.prepare("SELECT 1 FROM mem_sprints LIMIT 1").get(); } catch {
      return { content: [{ type: "text" as const, text: "Sprint system not initialized." }] };
    }

    if (sprint_id) {
      const sprint = db.prepare("SELECT * FROM mem_sprints WHERE id = ?").get(sprint_id) as any;
      if (!sprint) return { content: [{ type: "text" as const, text: `Sprint #${sprint_id} not found.` }] };

      const stories = db.prepare(`
        SELECT ss.*, t.title, t.priority FROM mem_sprint_stories ss
        JOIN tasks t ON ss.task_id = t.id WHERE ss.sprint_id = ?
        ORDER BY ss.status, t.priority DESC
      `).all(sprint_id) as any[];

      let text = `## Sprint: ${sprint.name} [${sprint.status}]\nProject: ${sprint.project}\n\n`;
      const done = stories.filter((s: any) => s.status === "done").length;
      text += `Progress: ${done}/${stories.length} stories\n\n`;

      for (const s of stories) {
        const session = s.assigned_session ? ` → ${s.assigned_session.slice(0, 8)}...` : "";
        const files: string[] = JSON.parse(s.locked_files || "[]");
        const fileStr = files.length > 0 ? ` [locks: ${files.join(", ")}]` : "";
        text += `- [${s.status}] ${s.title}${session}${fileStr}\n`;
      }

      return { content: [{ type: "text" as const, text }] };
    }

    // List all sprints
    const filter = project ? "WHERE project = ?" : "";
    const sprints = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id) as total,
        (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id AND status = 'done') as done
      FROM mem_sprints s ${filter} ORDER BY s.created_at DESC LIMIT 10
    `).all(...(project ? [project] : [])) as any[];

    if (sprints.length === 0) {
      return { content: [{ type: "text" as const, text: "No sprints found." }] };
    }

    let text = "## Sprints\n\n";
    for (const s of sprints) {
      text += `- #${s.id} [${s.status}] ${s.name} (${s.project}) — ${s.done}/${s.total} done\n`;
    }

    return { content: [{ type: "text" as const, text }] };
  }
);

// --- sprint_claim ---
server.tool(
  "sprint_claim",
  "Claim a story in an active sprint. Locks specified files to prevent conflicts with other sessions.",
  {
    story_id: z.number().describe("Sprint story ID to claim"),
    session_id: z.string().describe("Your Claude session ID"),
    lock_files: z.array(z.string()).optional().describe("File paths to lock while working on this story"),
  },
  async ({ story_id, session_id, lock_files }) => {
    const story = db.prepare("SELECT * FROM mem_sprint_stories WHERE id = ?").get(story_id) as any;
    if (!story) return { content: [{ type: "text" as const, text: `Story #${story_id} not found.` }] };
    if (story.status !== "pending") return { content: [{ type: "text" as const, text: `Story already ${story.status}.` }] };

    const files = lock_files || [];
    if (files.length > 0) {
      const active = db.prepare(`
        SELECT id, locked_files, assigned_session FROM mem_sprint_stories
        WHERE sprint_id = ? AND status IN ('claimed', 'in_progress') AND locked_files != '[]'
      `).all(story.sprint_id) as any[];

      for (const s of active) {
        const locked: string[] = JSON.parse(s.locked_files);
        const conflicts = files.filter((f) => locked.includes(f));
        if (conflicts.length > 0) {
          return { content: [{ type: "text" as const, text: `CONFLICT: Files ${conflicts.join(", ")} locked by session ${s.assigned_session?.slice(0, 8)}... (story #${s.id})` }] };
        }
      }
    }

    db.prepare(`
      UPDATE mem_sprint_stories SET assigned_session = ?, status = 'claimed', locked_files = ?, started_at = datetime('now') WHERE id = ?
    `).run(session_id, JSON.stringify(files), story_id);

    broadcast("task_updated", "", { type: "story_claimed", story_id, session_id });

    const task = db.prepare("SELECT title FROM tasks WHERE id = ?").get(story.task_id) as any;
    return { content: [{ type: "text" as const, text: `Claimed story #${story_id}: "${task?.title}"\nLocked files: ${files.length > 0 ? files.join(", ") : "none"}\nStatus: claimed → start working, then call story_complete when done.` }] };
  }
);

// --- sprint_release ---
server.tool(
  "sprint_release",
  "Release a claimed story back to pending. Unlocks all files.",
  {
    story_id: z.number().describe("Sprint story ID to release"),
  },
  async ({ story_id }) => {
    db.prepare(`
      UPDATE mem_sprint_stories SET assigned_session = NULL, status = 'pending', locked_files = '[]', started_at = NULL WHERE id = ?
    `).run(story_id);

    broadcast("task_updated", "", { type: "story_released", story_id });
    return { content: [{ type: "text" as const, text: `Story #${story_id} released. Files unlocked.` }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
