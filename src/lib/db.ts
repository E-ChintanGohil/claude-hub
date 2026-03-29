import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "db", "claude-hub.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const fs = require("fs");
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initSchema(db);
  }
  return db;
}

function initSchema(db: Database.Database) {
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
    CREATE INDEX IF NOT EXISTS idx_activity_project ON activity_log(project_slug);

    -- Memory System: Sessions
    CREATE TABLE IF NOT EXISTS mem_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claude_session_id TEXT UNIQUE NOT NULL,
      project TEXT NOT NULL,
      prompt_counter INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active' CHECK(status IN ('active', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      last_activity_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Memory System: User Prompts
    CREATE TABLE IF NOT EXISTS mem_prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      prompt_number INTEGER NOT NULL,
      prompt_text TEXT NOT NULL,
      project TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES mem_sessions(id) ON DELETE CASCADE
    );

    -- Memory System: Observations (AI-compressed tool usage)
    CREATE TABLE IF NOT EXISTS mem_observations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      prompt_number INTEGER,
      tool_name TEXT NOT NULL,
      project TEXT NOT NULL,
      title TEXT,
      subtitle TEXT,
      narrative TEXT,
      facts TEXT DEFAULT '[]',
      concepts TEXT DEFAULT '[]',
      type TEXT DEFAULT 'discovery' CHECK(type IN ('decision', 'bugfix', 'feature', 'refactor', 'discovery', 'change', 'investigation')),
      files_read TEXT DEFAULT '[]',
      files_modified TEXT DEFAULT '[]',
      raw_summary TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES mem_sessions(id) ON DELETE CASCADE
    );

    -- Memory System: Session Summaries
    CREATE TABLE IF NOT EXISTS mem_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      project TEXT NOT NULL,
      request TEXT,
      what_changed TEXT,
      decisions TEXT,
      discovered TEXT,
      blocked_or_incomplete TEXT,
      key_context TEXT,
      deferred_work TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES mem_sessions(id) ON DELETE CASCADE
    );

    -- Memory System: Project Settings (per-project injection config)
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

    -- Memory System: Instincts (learned behavioral patterns)
    CREATE TABLE IF NOT EXISTS mem_instincts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pattern TEXT NOT NULL,
      domain TEXT NOT NULL DEFAULT 'workflow' CHECK(domain IN ('code-style', 'testing', 'git', 'debugging', 'workflow', 'architecture')),
      confidence REAL NOT NULL DEFAULT 0.3 CHECK(confidence >= 0.1 AND confidence <= 0.9),
      project TEXT,
      is_global INTEGER DEFAULT 0,
      source_observations TEXT DEFAULT '[]',
      enabled INTEGER DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Sprint System: Parallel sessions
    CREATE TABLE IF NOT EXISTS mem_sprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      project TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planning' CHECK(status IN ('planning', 'active', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS mem_sprint_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sprint_id INTEGER NOT NULL,
      task_id INTEGER NOT NULL,
      assigned_session TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'claimed', 'in_progress', 'done', 'blocked')),
      locked_files TEXT DEFAULT '[]',
      started_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (sprint_id) REFERENCES mem_sprints(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    -- Memory System: Indexes
    CREATE INDEX IF NOT EXISTS idx_mem_sprints_project ON mem_sprints(project);
    CREATE INDEX IF NOT EXISTS idx_mem_sprints_status ON mem_sprints(status);
    CREATE INDEX IF NOT EXISTS idx_mem_sprint_stories_sprint ON mem_sprint_stories(sprint_id);
    CREATE INDEX IF NOT EXISTS idx_mem_sprint_stories_session ON mem_sprint_stories(assigned_session);
    CREATE INDEX IF NOT EXISTS idx_mem_instincts_project ON mem_instincts(project);
    CREATE INDEX IF NOT EXISTS idx_mem_instincts_domain ON mem_instincts(domain);
    CREATE INDEX IF NOT EXISTS idx_mem_instincts_confidence ON mem_instincts(confidence DESC);
    CREATE INDEX IF NOT EXISTS idx_mem_sessions_project ON mem_sessions(project);
    CREATE INDEX IF NOT EXISTS idx_mem_sessions_status ON mem_sessions(status);
    CREATE INDEX IF NOT EXISTS idx_mem_sessions_claude_id ON mem_sessions(claude_session_id);
    CREATE INDEX IF NOT EXISTS idx_mem_prompts_session ON mem_prompts(session_id);
    CREATE INDEX IF NOT EXISTS idx_mem_observations_session ON mem_observations(session_id);
    CREATE INDEX IF NOT EXISTS idx_mem_observations_project ON mem_observations(project);
    CREATE INDEX IF NOT EXISTS idx_mem_observations_type ON mem_observations(type);
    CREATE INDEX IF NOT EXISTS idx_mem_observations_created ON mem_observations(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_mem_summaries_session ON mem_summaries(session_id);
    CREATE INDEX IF NOT EXISTS idx_mem_summaries_project ON mem_summaries(project);

    -- Memory System: FTS5 Full-Text Search
    CREATE VIRTUAL TABLE IF NOT EXISTS mem_observations_fts USING fts5(
      title, subtitle, narrative, facts, concepts, files_read, files_modified,
      content=mem_observations, content_rowid=id
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS mem_summaries_fts USING fts5(
      request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work,
      content=mem_summaries, content_rowid=id
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS mem_prompts_fts USING fts5(
      prompt_text,
      content=mem_prompts, content_rowid=id
    );

    -- FTS5 sync triggers for observations
    CREATE TRIGGER IF NOT EXISTS mem_observations_ai AFTER INSERT ON mem_observations BEGIN
      INSERT INTO mem_observations_fts(rowid, title, subtitle, narrative, facts, concepts, files_read, files_modified)
      VALUES (new.id, new.title, new.subtitle, new.narrative, new.facts, new.concepts, new.files_read, new.files_modified);
    END;

    CREATE TRIGGER IF NOT EXISTS mem_observations_ad AFTER DELETE ON mem_observations BEGIN
      INSERT INTO mem_observations_fts(mem_observations_fts, rowid, title, subtitle, narrative, facts, concepts, files_read, files_modified)
      VALUES ('delete', old.id, old.title, old.subtitle, old.narrative, old.facts, old.concepts, old.files_read, old.files_modified);
    END;

    CREATE TRIGGER IF NOT EXISTS mem_observations_au AFTER UPDATE ON mem_observations BEGIN
      INSERT INTO mem_observations_fts(mem_observations_fts, rowid, title, subtitle, narrative, facts, concepts, files_read, files_modified)
      VALUES ('delete', old.id, old.title, old.subtitle, old.narrative, old.facts, old.concepts, old.files_read, old.files_modified);
      INSERT INTO mem_observations_fts(rowid, title, subtitle, narrative, facts, concepts, files_read, files_modified)
      VALUES (new.id, new.title, new.subtitle, new.narrative, new.facts, new.concepts, new.files_read, new.files_modified);
    END;

    -- FTS5 sync triggers for summaries
    CREATE TRIGGER IF NOT EXISTS mem_summaries_ai AFTER INSERT ON mem_summaries BEGIN
      INSERT INTO mem_summaries_fts(rowid, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work)
      VALUES (new.id, new.request, new.what_changed, new.decisions, new.discovered, new.blocked_or_incomplete, new.key_context, new.deferred_work);
    END;

    CREATE TRIGGER IF NOT EXISTS mem_summaries_ad AFTER DELETE ON mem_summaries BEGIN
      INSERT INTO mem_summaries_fts(mem_summaries_fts, rowid, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work)
      VALUES ('delete', old.id, old.request, old.what_changed, old.decisions, old.discovered, old.blocked_or_incomplete, old.key_context, old.deferred_work);
    END;

    -- FTS5 sync triggers for prompts
    CREATE TRIGGER IF NOT EXISTS mem_prompts_ai AFTER INSERT ON mem_prompts BEGIN
      INSERT INTO mem_prompts_fts(rowid, prompt_text) VALUES (new.id, new.prompt_text);
    END;

    CREATE TRIGGER IF NOT EXISTS mem_prompts_ad AFTER DELETE ON mem_prompts BEGIN
      INSERT INTO mem_prompts_fts(mem_prompts_fts, rowid, prompt_text) VALUES ('delete', old.id, old.prompt_text);
    END;
  `);

  // Migration: add images column if missing
  const cols = db.prepare("PRAGMA table_info(tasks)").all() as { name: string }[];
  if (!cols.find((c) => c.name === "images")) {
    db.exec("ALTER TABLE tasks ADD COLUMN images TEXT DEFAULT '[]'");
  }

  // Migration: add summary_source column to mem_summaries
  const sumCols = db.prepare("PRAGMA table_info(mem_summaries)").all() as { name: string }[];
  if (!sumCols.find((c) => c.name === "summary_source")) {
    db.exec("ALTER TABLE mem_summaries ADD COLUMN summary_source TEXT DEFAULT 'manual'");
  }

  // Migration: add acceptance_criteria column to tasks
  if (!cols.find((c) => c.name === "acceptance_criteria")) {
    db.exec("ALTER TABLE tasks ADD COLUMN acceptance_criteria TEXT DEFAULT ''");
  }

  // Migration: add new summary fields (v2 summary redesign)
  const sumCols2 = sumCols.map((c) => c.name);
  if (!sumCols2.includes("what_changed")) {
    db.exec(`
      ALTER TABLE mem_summaries ADD COLUMN what_changed TEXT;
      ALTER TABLE mem_summaries ADD COLUMN decisions TEXT;
      ALTER TABLE mem_summaries ADD COLUMN discovered TEXT;
      ALTER TABLE mem_summaries ADD COLUMN blocked_or_incomplete TEXT;
      ALTER TABLE mem_summaries ADD COLUMN key_context TEXT;
      ALTER TABLE mem_summaries ADD COLUMN deferred_work TEXT;
    `);
  }

  // Migration: drop legacy v1 summary columns + rebuild FTS
  if (sumCols2.includes("investigated")) {
    // Must drop triggers and FTS BEFORE dropping columns (triggers reference old columns)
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

      CREATE TRIGGER mem_summaries_ai AFTER INSERT ON mem_summaries BEGIN
        INSERT INTO mem_summaries_fts(rowid, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work)
        VALUES (new.id, new.request, new.what_changed, new.decisions, new.discovered, new.blocked_or_incomplete, new.key_context, new.deferred_work);
      END;

      CREATE TRIGGER mem_summaries_ad AFTER DELETE ON mem_summaries BEGIN
        INSERT INTO mem_summaries_fts(mem_summaries_fts, rowid, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work)
        VALUES ('delete', old.id, old.request, old.what_changed, old.decisions, old.discovered, old.blocked_or_incomplete, old.key_context, old.deferred_work);
      END;

      INSERT INTO mem_summaries_fts(rowid, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work)
        SELECT id, request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work FROM mem_summaries;
    `);
  }
}

export type Task = {
  id: number;
  project_slug: string;
  title: string;
  description: string;
  status: "pending" | "in_progress" | "done";
  priority: "low" | "medium" | "high" | "urgent";
  images: string; // JSON array of filenames
  acceptance_criteria: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type ActivityLog = {
  id: number;
  project_slug: string | null;
  task_id: number | null;
  action: string;
  details: string;
  created_at: string;
};

// Memory System Types
export type MemSession = {
  id: number;
  claude_session_id: string;
  project: string;
  prompt_counter: number;
  status: "active" | "completed";
  created_at: string;
  completed_at: string | null;
  last_activity_at: string;
};

export type MemPrompt = {
  id: number;
  session_id: number;
  prompt_number: number;
  prompt_text: string;
  project: string;
  created_at: string;
};

export type MemObservation = {
  id: number;
  session_id: number;
  prompt_number: number | null;
  tool_name: string;
  project: string;
  title: string | null;
  subtitle: string | null;
  narrative: string | null;
  facts: string; // JSON array
  concepts: string; // JSON array
  type: "decision" | "bugfix" | "feature" | "refactor" | "discovery" | "change" | "investigation";
  files_read: string; // JSON array
  files_modified: string; // JSON array
  raw_summary: string | null;
  created_at: string;
};

export type MemSummary = {
  id: number;
  session_id: number;
  project: string;
  request: string | null;
  what_changed: string | null;
  decisions: string | null;
  discovered: string | null;
  blocked_or_incomplete: string | null;
  key_context: string | null;
  deferred_work: string | null;
  summary_source: "manual" | "ai_transcript" | "ai_structured";
  created_at: string;
};

export type MemProjectSettings = {
  id: number;
  project: string;
  observation_limit: number;
  session_range: number;
  type_filters: string; // JSON array
  concept_filters: string; // JSON array
  include_summary: number; // 0 or 1
  show_token_cost: number; // 0 or 1
  compression_model: string;
  created_at: string;
  updated_at: string;
};

export type MemInstinct = {
  id: number;
  pattern: string;
  domain: "code-style" | "testing" | "git" | "debugging" | "workflow" | "architecture";
  confidence: number;
  project: string | null;
  is_global: number; // 0 or 1
  source_observations: string; // JSON array of observation IDs
  enabled: number; // 0 or 1
  created_at: string;
  updated_at: string;
};

export type MemSprint = {
  id: number;
  name: string;
  project: string;
  status: "planning" | "active" | "completed";
  created_at: string;
  completed_at: string | null;
};

export type MemSprintStory = {
  id: number;
  sprint_id: number;
  task_id: number;
  assigned_session: string | null;
  status: "pending" | "claimed" | "in_progress" | "done" | "blocked";
  locked_files: string; // JSON array
  started_at: string | null;
  completed_at: string | null;
};
