# References and Inspirations

This document tracks the external projects, research, and ideas that influenced Claude Hub's design and implementation.

## Memory System Architecture

### claude-mem (thedotmack/claude-mem)
- **What**: SQLite + FTS5 memory system for Claude Code with biomimetic memory model
- **What we adopted**: The core idea of using Claude Code hooks (SessionStart, PostToolUse, Stop) to capture session data into a SQLite database with FTS5 full-text search. The concept of "observations" as compressed tool usage records.
- **What we changed**: We built a full Next.js dashboard around it instead of a standalone viewer. Added project-scoped settings, concept taxonomy, instincts (learned behavioral patterns), and sprint coordination for parallel sessions.
- **URL**: https://github.com/thedotmack/claude-mem

### Superpowers (obra/superpowers)
- **What**: Claude Code enhancement framework
- **What we adopted**: The idea of skill-based slash commands and structured agent workflows.
- **What we changed**: Integrated skills as part of the dashboard's guide page rather than standalone files. Built a visual sprint board for multi-session coordination instead of text-based coordination.

### BMAD Method (bmad-code)
- **What**: Structured methodology for AI-assisted development
- **What we adopted**: The concept of breaking large tasks into atomic stories with acceptance criteria, tracked as tasks.
- **What we changed**: Implemented as a task board with kanban columns, drag-drop, and progress rings per project.

### SuperClaude Framework
- **What**: Claude Code configuration framework with persona-based agents
- **What we adopted**: The idea of specialized agents mapped to specific task types (Database Optimizer for queries, Security Engineer for auth code, etc.).
- **What we changed**: Built an agent guide system (agent-guide.md) with trigger-based routing rather than persona files.

## Session Summary Redesign (v2)

### CodeRabbit's Extraction Pattern
- **What**: CodeRabbit's approach to code review uses "extract, don't generate" — only reporting what is explicitly present in the diff rather than inferring or summarizing.
- **What we adopted**: The anti-filler extraction prompt pattern with WRONG/RIGHT examples. The instruction "If not present, return empty string. Empty is correct; guessing is wrong."
- **Applied in**: `src/lib/memory-compress.ts` — `compressTranscript()` function

### Research Findings (2026-03-28)
Investigation into why AI session summaries produced generic noise ("deploy the server", "no follow-up needed") led to these design decisions:

1. **Pre-structure input from observations**: Instead of sending raw transcripts to AI, aggregate observation titles, files modified, concepts, and types first. The AI then extracts rather than generates.
2. **Skip AI for lightweight sessions**: Sessions with fewer than 5 observations get a deterministic factual summary (files changed, deferred work) — no AI needed.
3. **Deterministic deferred work extraction**: Parse `mem_prompts` for TODO/later/out-of-scope patterns using regex, not AI. Reliable and free.
4. **New schema fields**: Replaced vague fields (investigated/learned/completed/next_steps/notes) with action-oriented fields (what_changed/decisions/discovered/blocked_or_incomplete/key_context/deferred_work).

## Dashboard and Analytics

### Recharts + CSS Variables
- **Approach**: All charts use CSS custom properties (`var(--chart-1)`, etc.) mapped to oklch colors for automatic dark/light theme support.
- **Why**: Avoids hardcoded hex colors that break in one theme. Charts adapt to the theme without any JavaScript logic.

### Focus Score Algorithm
- **Formula**: `100 * exp(-3 * (switches / (observations - 1)))`
- **Rationale**: Exponential decay that accounts for project switch rate relative to total observations. Coefficient 3 is forgiving — rewards sustained focus without penalizing necessary context switches. Examples: 21 switches in 241 obs = ~75 (good), 80 in 506 = ~38 (scattered).

### AI-Powered Insights
- **Approach**: Section-specific prompts for 6 dashboard sections (stats, focus, read/write, tools, cost, time). Each follows an observation-reinforcement-action structure.
- **Why**: Generic "analyze this data" prompts produce generic output. Section-specific prompts with structured response formats produce actionable insights.

## Instinct System

- **Concept**: Learned behavioral patterns that reinforce over time. When a user corrects Claude ("don't mock the database"), an instinct is created with confidence 0.3. Successful application increases confidence (+0.1), contradictions decrease it (-0.1).
- **Inspiration**: Spaced repetition systems and behavioral reinforcement learning. The confidence range (0.1-0.9) prevents both premature deletion and over-confidence.

## Technical Decisions

### SQLite over PostgreSQL
- **Why**: Single-user dashboard, no concurrent writes, zero deployment overhead. WAL mode handles the read-heavy workload. better-sqlite3 gives synchronous API — no async needed for queries.

### MCP Server for Claude Code Integration
- **Why**: The MCP (Model Context Protocol) server allows Claude Code sessions to directly query tasks, search memory, and inject context without HTTP calls. Runs as a stdio process alongside Claude Code.

### Next.js App Router (Server Components)
- **Why**: Server components fetch data directly from SQLite without API round-trips. Client components only used where interactivity is needed (task board, date picker, charts).

## Project Timeline

| Date | Milestone |
|------|-----------|
| 2026-03-25 | Initial project setup — Next.js + SQLite + task CRUD |
| 2026-03-26 | Memory system hooks (session-start, stop, post-tool) |
| 2026-03-26 | Research into claude-mem, Superpowers, BMAD, SuperClaude, gstack |
| 2026-03-26 | FTS5 full-text search, concept taxonomy, observation compression |
| 2026-03-27 | MCP server, instinct system, sprint coordination |
| 2026-03-28 | Dashboard analytics, charts, AI insights, retro page |
| 2026-03-28 | Session summary v2 — structured extraction with anti-filler prompts |
| 2026-03-29 | Summary schema migration, UI polish, bug fixes |
