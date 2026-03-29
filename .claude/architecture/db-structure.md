# Database Structure
Database: SQLite (better-sqlite3, WAL mode)
Path: db/claude-hub.db

## tasks
- id: INTEGER (PK, autoincrement)
- project_slug: TEXT (NOT NULL, indexed)
- title: TEXT (NOT NULL)
- description: TEXT (default '')
- status: TEXT (pending|in_progress|done, indexed)
- priority: TEXT (low|medium|high|urgent)
- images: TEXT (JSON array of filenames, default '[]')
- acceptance_criteria: TEXT (default '', markdown checklist for /story)
- created_at: TEXT (datetime)
- updated_at: TEXT (datetime)
- completed_at: TEXT (nullable)

## activity_log
- id: INTEGER (PK)
- project_slug: TEXT (indexed)
- task_id: INTEGER (FK -> tasks.id, ON DELETE SET NULL)
- action: TEXT (created|status_changed|deleted)
- details: TEXT
- created_at: TEXT

## mem_sessions
- id: INTEGER (PK)
- claude_session_id: TEXT (UNIQUE, indexed)
- project: TEXT (indexed)
- prompt_counter: INTEGER (default 0)
- status: TEXT (active|completed, indexed)
- created_at: TEXT
- completed_at: TEXT (nullable)
- last_activity_at: TEXT

## mem_prompts
- id: INTEGER (PK)
- session_id: INTEGER (FK -> mem_sessions.id, CASCADE)
- prompt_number: INTEGER
- prompt_text: TEXT
- project: TEXT
- created_at: TEXT

## mem_observations
- id: INTEGER (PK)
- session_id: INTEGER (FK -> mem_sessions.id, CASCADE)
- prompt_number: INTEGER (nullable)
- tool_name: TEXT
- project: TEXT (indexed)
- title: TEXT, subtitle: TEXT, narrative: TEXT
- facts: TEXT (JSON array), concepts: TEXT (JSON array)
- type: TEXT (decision|bugfix|feature|refactor|discovery|change|investigation, indexed)
- files_read: TEXT (JSON), files_modified: TEXT (JSON)
- raw_summary: TEXT
- created_at: TEXT (indexed DESC)

## mem_summaries
- id: INTEGER (PK)
- session_id: INTEGER (FK -> mem_sessions.id, CASCADE)
- project: TEXT (indexed)
- request: TEXT (nullable)
- what_changed: TEXT (nullable) — files/code/config actually modified
- decisions: TEXT (nullable) — explicit choices made and why
- discovered: TEXT (nullable) — things learned during session
- blocked_or_incomplete: TEXT (nullable) — unfinished work or unresolved errors
- key_context: TEXT (nullable) — gotchas, constraints, dependencies for future sessions
- deferred_work: TEXT (nullable) — items explicitly postponed or marked for later
- summary_source: TEXT (manual|ai_transcript|ai_structured, default 'manual')
- created_at: TEXT

## mem_project_settings
- id: INTEGER (PK)
- project: TEXT (UNIQUE, NOT NULL)
- observation_limit: INTEGER (default 50)
- session_range: INTEGER (default 3)
- type_filters: TEXT (JSON array, default '[]')
- concept_filters: TEXT (JSON array, default '[]')
- include_summary: INTEGER (0|1, default 1)
- show_token_cost: INTEGER (0|1, default 0)
- compression_model: TEXT (default 'claude-sonnet-4-20250514')
- created_at: TEXT
- updated_at: TEXT

## mem_instincts
- id: INTEGER (PK)
- pattern: TEXT (NOT NULL) — behavioral rule text
- domain: TEXT (code-style|testing|git|debugging|workflow|architecture)
- confidence: REAL (0.1-0.9, default 0.3)
- project: TEXT (nullable — NULL for global)
- is_global: INTEGER (0|1, default 0)
- source_observations: TEXT (JSON array of observation IDs)
- enabled: INTEGER (0|1, default 1)
- created_at: TEXT
- updated_at: TEXT

## mem_sprints
- id: INTEGER (PK)
- name: TEXT (NOT NULL)
- project: TEXT (NOT NULL)
- status: TEXT (planning|active|completed)
- created_at: TEXT
- completed_at: TEXT (nullable)

## mem_sprint_stories
- id: INTEGER (PK)
- sprint_id: INTEGER (FK -> mem_sprints.id, CASCADE)
- task_id: INTEGER (FK -> tasks.id, CASCADE)
- assigned_session: TEXT (nullable — Claude session ID)
- status: TEXT (pending|claimed|in_progress|done|blocked)
- locked_files: TEXT (JSON array of file paths)
- started_at: TEXT (nullable)
- completed_at: TEXT (nullable)

## FTS5 Virtual Tables (auto-synced via triggers)
- mem_observations_fts: title, subtitle, narrative, facts, concepts, files_read, files_modified
- mem_summaries_fts: request, what_changed, decisions, discovered, blocked_or_incomplete, key_context, deferred_work
- mem_prompts_fts: prompt_text
