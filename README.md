# Claude Hub

A personal project management and AI memory dashboard for [Claude Code](https://docs.anthropic.com/en/docs/claude-code). Aggregates tasks, sessions, observations, and memory across all your projects in `~/Projects` into a single web interface.

Claude Hub captures what Claude does across sessions -- what files were read, what decisions were made, what got deferred -- and makes that history searchable, browsable, and automatically injectable into future sessions. It also provides a kanban task board, sprint coordination, instinct tracking, and analytics.

## Screenshots

> Screenshots coming soon.

## Features

**Task Board** -- Kanban-style board with three columns (pending, in progress, done), drag-and-drop, priority levels, image attachments, and per-project filtering.

**Memory System** -- Automatic capture and storage of Claude Code session data:
- **Sessions** -- tracks every Claude Code session with start/end times and activity counts
- **Observations** -- AI-compressed records of every tool call (file reads, edits, bash commands, searches) with extracted concepts, facts, and file references
- **Summaries** -- end-of-session structured summaries with what changed, decisions made, things discovered, deferred work, and key context for future sessions
- **Prompts** -- stores user prompts (with private content stripped) for transcript-based summary generation
- **Context Injection** -- automatically injects relevant observations and summaries from prior sessions when a new session starts, with per-project configuration for limits, type filters, and concept filters

**Instincts** -- behavioral rules that Claude learns from user corrections. Tracks pattern, domain (code-style, testing, git, debugging, workflow, architecture), confidence score (0.1-0.9), and whether the instinct is global or project-scoped. Confidence increases on reinforcement and decreases on contradiction.

**Sprints** -- parallel task coordination for multi-session work. Assign stories from the task board, claim them with file-level locks to prevent conflicts between concurrent Claude sessions, and track progress.

**Project Discovery** -- automatically scans `~/Projects` for projects, detects type (Next.js, React, PHP, Python, Go, Rust, etc.), reads CLAUDE.md configuration, and surfaces architecture files, memory files, settings, and work logs.

**Global Search** -- Cmd+K search across projects, tasks, CLAUDE.md files, memory observations, and architecture files. Memory search uses FTS5 full-text search with optional ChromaDB vector search for semantic matching.

**Retro / Analytics** -- weekly retrospective dashboard with daily activity charts, observation type breakdowns, concept frequency analysis, session streaks, and instinct statistics.

**Work Logs** -- browse `.claude/logs/` markdown files across all projects with project and date range filtering.

**MCP Server** -- exposes task and memory operations as MCP tools so Claude Code can manage tasks, search memory, check sprint status, and inject context directly from the CLI.

## Tech Stack

- **Framework**: Next.js 16, React 19, TypeScript
- **Styling**: Tailwind CSS v4, shadcn/ui (base-ui/react)
- **Database**: SQLite via better-sqlite3 (WAL mode, auto-created)
- **Animations**: framer-motion
- **Charts**: recharts
- **Dates**: date-fns
- **AI**: Anthropic SDK (for observation compression and summary extraction)
- **Search**: FTS5 (built-in), ChromaDB (optional, for vector/semantic search)
- **MCP**: @modelcontextprotocol/sdk

## Prerequisites

- Node.js 22+
- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) installed (for hooks integration)
- An Anthropic API key (set as `ANTHROPIC_API_KEY` environment variable, used for AI-powered observation compression)

## Setup

### 1. Clone and install

```bash
git clone <repo-url> ~/Projects/claude-hub
cd ~/Projects/claude-hub
npm install
```

### 2. Run in development

```bash
npm run dev
```

The dashboard starts at `http://localhost:3456`.

The SQLite database is created automatically at `db/claude-hub.db` on first run. No manual database setup is needed.

### 3. Build for production

```bash
npm run build
npm start
```

### 4. Optional: run as a LaunchAgent (macOS)

For always-on service, create a LaunchAgent plist at `~/Library/LaunchAgents/com.claude.hub.plist` that runs `npm start` in the project directory. Then load it:

```bash
launchctl load ~/Library/LaunchAgents/com.claude.hub.plist
```

After code changes, rebuild and restart:

```bash
cd ~/Projects/claude-hub && npm run build
launchctl unload ~/Library/LaunchAgents/com.claude.hub.plist
launchctl load ~/Library/LaunchAgents/com.claude.hub.plist
```

## Claude Code Hooks

Claude Hub captures session data through [Claude Code hooks](https://docs.anthropic.com/en/docs/claude-code/hooks) -- shell scripts that fire on specific lifecycle events. The hooks live in `~/.claude/hooks/memory/` and send data to the Claude Hub API at `http://localhost:3456/api/memory`.

### Hook overview

| Hook | Event | What it does |
|------|-------|-------------|
| `session-start.sh` | Session init, `/clear`, context compaction | Registers the session and injects prior context (observations + summaries) into the new session |
| `prompt-submit.sh` | User submits a prompt | Stores the prompt text (strips `<private>` tags) for transcript-based summary generation |
| `post-tool.sh` | After any tool call | Captures the tool name, input, output, and file paths; sends to API for AI-powered compression into structured observations |
| `stop.sh` | Claude pauses or stops | Reads the last 20 transcript entries, fetches observation data, and sends both to the API for structured summary extraction |
| `session-end.sh` | Session closes | Marks the session as completed |
| `config.sh` | Shared config | Defines the API endpoint (`MEMORY_API`), timeout, and project resolution logic |

### Configuration

Edit `~/.claude/hooks/memory/config.sh` to change the API endpoint or project resolution behavior:

```bash
MEMORY_API="http://localhost:3456/api/memory"
MEMORY_TIMEOUT=3
PROJECTS_ROOT="$HOME/Projects"
```

The `resolve_project` function determines the project name from the working directory:
1. If under `~/Projects/`, uses the root directory name (e.g., `~/Projects/my-app/src` resolves to `my-app`)
2. Otherwise, walks up the directory tree looking for a `CLAUDE.md` file
3. Falls back to `basename` of the current directory

### Hook registration

Hooks are registered in your Claude Code settings. Refer to the [Claude Code hooks documentation](https://docs.anthropic.com/en/docs/claude-code/hooks) for the exact configuration format in `~/.claude/settings.json`.

## MCP Server

The MCP server (`mcp-server.ts`) exposes Claude Hub's task and memory operations as [Model Context Protocol](https://modelcontextprotocol.io) tools, allowing Claude Code to interact with the dashboard directly from the CLI.

### Available tools

| Tool | Description |
|------|-------------|
| `task_list` | List tasks, optionally filtered by project and status |
| `task_create` | Create a task with project, title, description, and priority |
| `task_update` | Update a task's status, title, description, or priority |
| `task_delete` | Delete a task |
| `task_stats` | Get task counts (total, pending, in progress, done) with per-project breakdown |
| `memory_search` | FTS5 search across observations and summaries with optional concept filter |
| `memory_inject` | Get context from previous sessions for a project (respects per-project settings) |
| `memory_stats` | Get session, observation, summary, and prompt counts with type breakdown |
| `instinct_status` | List instincts with confidence scores and domain stats |
| `sprint_status` | Get sprint progress, story assignments, and file locks |
| `sprint_claim` | Claim a sprint story with file-level conflict detection |
| `sprint_release` | Release a sprint story and unlock files |

### Setup

Add the MCP server to your Claude Code configuration at `~/.claude/.mcp.json`:

```json
{
  "mcpServers": {
    "claude-hub-tasks": {
      "command": "npx",
      "args": ["tsx", "/path/to/claude-hub/mcp-server.ts"]
    }
  }
}
```

Then enable it in `~/.claude/settings.json`:

```json
{
  "enabledMcpjsonServers": ["claude-hub-tasks"]
}
```

## Project Structure

```
src/
  app/
    page.tsx                  # Dashboard: stats, activity feed, project list
    tasks/page.tsx            # Kanban task board
    projects/page.tsx         # Project grid with auto-discovery
    projects/[slug]/page.tsx  # Project detail: tasks, CLAUDE.md, memory, architecture, logs
    memory/page.tsx           # Memory browser: sessions, summaries, observations
    instincts/page.tsx        # Instinct manager with confidence tracking
    sprints/page.tsx          # Sprint board with file lock coordination
    retro/page.tsx            # Weekly retro with charts and analytics
    settings/page.tsx         # Global CLAUDE.md editor, settings, memory manager
    logs/page.tsx             # Work log viewer with date/project filtering
    guide/page.tsx            # Interactive skills and workflow guide
    api/memory/route.ts       # Memory API (POST actions + GET queries)
  components/
    sidebar.tsx               # Navigation with global search
    task-board.tsx             # Kanban with drag-drop and dialogs
    global-search.tsx          # Cmd+K search across all data
    instinct-manager.tsx       # Instinct CRUD with confidence bars
    sprint-board.tsx           # Sprint stories with file locks
    memory-manager.tsx         # Memory file CRUD
    logs-viewer.tsx            # Log browser with filters
    ui/                        # shadcn/ui primitives
  lib/
    db.ts                      # SQLite singleton, schema, FTS5, triggers
    actions.ts                 # Server actions: tasks, projects, settings, search
    scanner.ts                 # Project discovery across ~/Projects
    memory-actions.ts          # Memory + instinct queries
    memory-compress.ts         # AI-powered observation and summary compression
    sprint-actions.ts          # Sprint CRUD and file lock management
    memory-vector.ts           # ChromaDB vector indexing and search

mcp-server.ts                  # MCP server for CLI integration
db/claude-hub.db               # SQLite database (auto-created)
```

## API Reference

All memory and session operations go through a single endpoint.

### POST /api/memory

Send `{ "action": "<action>", ...payload }` as JSON.

| Action | Purpose |
|--------|---------|
| `session_start` | Register or resume a session |
| `prompt` | Store a user prompt |
| `observation` | Store a tool-use observation (triggers AI compression) |
| `summary` | Generate a structured session summary (supports transcript input) |
| `session_end` | Mark a session as completed |
| `instinct_create` | Create a behavioral instinct |
| `instinct_update` | Update instinct pattern, domain, confidence, or enabled state |
| `instinct_delete` | Delete an instinct |
| `sprint_create` | Create a sprint with story assignments |
| `sprint_start` | Activate a sprint |
| `sprint_complete` | Complete a sprint |
| `story_claim` | Claim a story with file locks (409 on conflict) |
| `story_start` | Set a story to in-progress |
| `story_complete` | Mark a story done and unlock files |
| `story_release` | Release a story back to pending |
| `story_lock_files` | Add file locks to a story (409 on conflict) |

### GET /api/memory?action=...

| Action | Parameters | Returns |
|--------|-----------|---------|
| `inject` | `project`, `limit` | Observations + summaries filtered by per-project settings |
| `search` | `q`, `project`, `limit` | FTS5 + ChromaDB hybrid search results |
| `stats` | `project` | Counts and type breakdown |
| `observations` | `ids` | Full observation details by ID |
| `timeline` | `id`, `range` | Observations around a given ID in the same session |
| `session_observations` | `session_id` | Aggregated observation data for a session |
| `project_settings` | `project` | Per-project memory injection configuration |
| `instincts` | `project`, `domain` | List instincts with stats |
| `context_health` | `session_id` | Session depth and status (HEALTHY/WARMING/HOT/CRITICAL) |
| `sprints` | `project` | List sprints with story counts |
| `sprint` | `id` | Sprint detail with stories and file locks |
| `cookies` | `browser`, `domain` | Import decrypted Chromium cookies for Playwright |

## Database

Claude Hub uses SQLite with WAL mode for concurrent read access. The database file is created automatically at `db/claude-hub.db` on first run -- no migrations or setup required.

### Tables

| Table | Purpose |
|-------|---------|
| `tasks` | Task board items with project, status, priority, images, acceptance criteria |
| `activity_log` | Task activity audit trail |
| `mem_sessions` | Claude Code session tracking |
| `mem_prompts` | User prompt history (private content stripped) |
| `mem_observations` | AI-compressed tool-use observations with concepts, facts, and file references |
| `mem_summaries` | Structured session summaries (what changed, decisions, discoveries, deferred work) |
| `mem_project_settings` | Per-project memory injection configuration (limits, filters, model) |
| `mem_instincts` | Behavioral rules with domain, confidence, and scope |
| `mem_sprints` | Sprint definitions |
| `mem_sprint_stories` | Sprint story assignments with file locks |

FTS5 virtual tables (`mem_observations_fts`, `mem_summaries_fts`, `mem_prompts_fts`) are auto-synced via triggers for full-text search.

## License

Private project. Not licensed for redistribution.
