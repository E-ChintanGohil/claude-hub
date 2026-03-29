# Project: Claude Hub

@AGENTS.md

## Overview
- Project management and memory dashboard for Claude Code — aggregates projects, tasks, sessions, and observations across ~/Projects
- Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui + SQLite (better-sqlite3) + MCP server

## Deployment

claude-hub runs in **production mode** via LaunchAgent on `hub.claude:3456`.

After ANY code change, you MUST:
1. `cd ~/Projects/claude-hub && npm run build`
2. `launchctl unload ~/Library/LaunchAgents/com.claude.hub.plist && sleep 2 && launchctl load ~/Library/LaunchAgents/com.claude.hub.plist`

Do this automatically after editing files — don't ask, just rebuild and restart.

## Commands
- `npm run dev` — dev server on 0.0.0.0:3456
- `npm run build` — production build
- `npm start` — production server on 0.0.0.0:3456
- `npm run lint` — eslint

## Architecture Index
- ALWAYS check these index files BEFORE scanning source files:
  - @.claude/architecture/file-map.md
  - @.claude/architecture/function-map.md
  - @.claude/architecture/db-structure.md
  - @.claude/architecture/api-map.md
- After creating new files/functions/schema/endpoints, silently append to the relevant file.

## Specialized Agents for This Project
- Full agent reference: @~/.claude/agent-guide.md
- **Code Reviewer** — after completing any feature or fix
- **Reality Checker** — before marking anything production-ready
- **Security Engineer** — when touching memory API, file operations, or settings writes
- **Frontend Developer** — for React/Next.js UI implementation
- **Database Optimizer** — when modifying SQLite schema, queries, or adding indexes
- **MCP Builder** — when modifying mcp-server.ts

## Conventions
- File naming: kebab-case for components, camelCase for lib
- Components in src/components/, pages in src/app/ (Next.js App Router)
- Server actions in src/lib/actions.ts, DB in src/lib/db.ts
- shadcn/ui components in src/components/ui/ (don't modify these directly)
- No test framework configured

## Environment
- Node.js, Next.js 16, React 19
- SQLite database at db/claude-hub.db (WAL mode, auto-created)
- MCP server: mcp-server.ts (runs via npx tsx, shares same DB)
- Custom dev origin: hub.claude (configured in next.config.ts)

## Gotchas
- Next.js 16 has breaking API changes from training data — check node_modules/next/dist/docs/ before writing code
- @base-ui/react replaces radix-ui primitives — shadcn components use `render` prop pattern, not `asChild`
- SQLite is synchronous (better-sqlite3) — all DB calls block, no async needed for queries
- MCP server duplicates schema initialization from src/lib/db.ts — keep both in sync
- Memory FTS5 tables use triggers for sync — don't insert into FTS tables directly
- Images stored on filesystem at public/uploads/tasks/{id}/

## Work Log
- Work logs stored in `.claude/logs/YYYY-MM-DD.md`
- After completing each task, silently append an entry
