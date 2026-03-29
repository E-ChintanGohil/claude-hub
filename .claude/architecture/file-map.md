# File Map

src/
  app/
    layout.tsx              - Root layout: fonts (Inter + JetBrains Mono), Sidebar wrapper, Toaster
    page.tsx                - Dashboard: task stats cards, activity feed, project list, tasks by project
    globals.css             - Tailwind v4 config, oklch color system, dark/light theme vars
    error.tsx               - Error boundary component
    loading.tsx             - Root loading spinner
    tasks/
      page.tsx              - Task board page (fetches tasks + projects, renders TaskBoard)
    projects/
      page.tsx              - Projects grid: all discovered projects with metadata + deleted projects
      [slug]/page.tsx       - Project detail: tabbed view (tasks, CLAUDE.md, memory, architecture, settings, logs)
    settings/page.tsx       - Global settings: CLAUDE.md editor, settings.json editor, memory manager
    memory/page.tsx         - Memory browser: stats cards, sessions list, summaries, observations grid, concept filter
    instincts/page.tsx      - Instinct manager: stats, domain filter, CRUD, confidence bars, how-it-works
    sprints/page.tsx        - Sprint board: stats, sprint list, story assignments, file locks, progress bars
    retro/page.tsx          - Weekly retro: sessions, observations, streak, daily activity chart, type breakdown, concept chart, instinct stats
    logs/page.tsx           - Work logs page (fetches logs + projects, renders LogsViewer)
    guide/page.tsx          - Interactive guide: skills, agents, design commands, workflow, memory, best practices
    api/memory/route.ts     - Memory API: POST (session_start, prompt, observation, summary w/ transcript, session_end) + GET (inject w/ project settings, search, timeline, observations, stats, project_settings)

  components/
    sidebar.tsx             - Left nav (desktop) + mobile hamburger sheet, 8 nav items + global search
    task-board.tsx          - Kanban: 3 columns, drag-drop, filters, create/edit/delete dialogs, image upload
    global-search.tsx       - Cmd+K search: projects, tasks, CLAUDE.md, memory, architecture
    breadcrumbs.tsx         - Route-aware breadcrumb trail
    editor-panel.tsx        - Markdown/JSON editor with preview toggle, save, unsaved indicator
    memory-manager.tsx      - Memory file CRUD: create, edit, delete, expand/collapse, type badges
    memory-settings-panel.tsx - Client component: per-project memory injection config (limits, type/concept filters, model, toggles)
    instinct-manager.tsx    - Client component: instinct CRUD, domain filter, confidence adjust, enable/disable
    sprint-board.tsx        - Client component: sprint story list, file locks, progress, start/complete actions
    logs-viewer.tsx         - Log viewer: project filter, date range filter, markdown rendering
    markdown-content.tsx    - React-markdown wrapper with tailwind typography
    project-filter.tsx      - Project dropdown for memory/retro filtering
    searchable-select.tsx   - Select with search/filter input
    count-up.tsx            - Client component: animated count-up numbers from 0 (ease-out cubic)
    tilt-card.tsx           - Client component: hover tilt effect using perspective + rotateX/Y
    deleted-project-card.tsx - Deleted project display with purge button
    motion.tsx              - Client component: framer-motion wrappers (FadeIn, StaggerContainer, StaggerItem, ScrollReveal)
    ui/                     - shadcn components: badge, button, card, dialog, dropdown-menu, input, scroll-area, select, separator, sheet, tabs, textarea, tooltip

  lib/
    db.ts                   - SQLite init, schema (tasks, activity_log, mem_sessions, mem_observations, mem_summaries, mem_prompts, mem_project_settings, mem_instincts, FTS5 tables), type exports
    actions.ts              - Server actions: CRUD for tasks/projects/settings/memory/logs, global search, task stats
    scanner.ts              - Project discovery: scans ~/Projects, detects types (Next.js/React/PHP/Python/Go/Rust), reads CLAUDE.md/settings/memory/architecture/logs
    memory-actions.ts       - Memory queries: sessions, observations (with concept filter), summaries, stats, FTS5 search, project settings CRUD, concept stats
    memory-compress.ts      - AI compression: multi-provider fallback (Sonnet → Haiku), concept taxonomy, observation compression, transcript summary compression
    cookie-import.ts        - Chromium cookie import: reads Chrome/Arc/Brave/Edge cookie DB, decrypts via macOS Keychain, exports for Playwright injection
    sprint-actions.ts       - Sprint CRUD, story assignment, file lock tracking, conflict detection
    memory-vector.ts        - ChromaDB vector indexing + search for semantic memory
    utils.ts                - cn() utility for class merging

mcp-server.ts               - MCP server: task_list, task_create, task_update, task_delete, task_stats, memory_search, memory_inject, memory_stats, instinct_status, sprint_status, sprint_claim, sprint_release
db/claude-hub.db            - SQLite database file (WAL mode)
