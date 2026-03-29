# Function Map

## Database (db.ts)
- getDb() -> SQLite database singleton, auto-creates schema + FTS5 + triggers

## Server Actions (actions.ts)
- fetchProjects() -> scans ~/Projects, returns ProjectInfo[]
- fetchDeletedProjects() -> projects with tasks but no directory
- purgeDeletedProject(slug) -> deletes tasks + activity for slug
- fetchTasks(filters?) -> tasks ordered by priority
- createTask(data) -> INSERT + activity log
- updateTask(id, data) -> UPDATE + status change logging
- deleteTask(id) -> DELETE + activity log
- uploadTaskImage(taskId, formData) -> saves to public/uploads/tasks/{id}/
- removeTaskImage(taskId, filename) -> deletes file + updates JSON array
- fetchActivity(limit) -> recent activity_log entries
- fetchTaskStats() -> total/pending/in_progress/done + byProject breakdown
- fetchClaudeMd(slug?) -> reads CLAUDE.md (project or global)
- saveClaudeMdAction(content, slug?) -> writes CLAUDE.md
- fetchSettings(slug?) -> reads settings.json + settings.local.json
- saveSettingsAction(content, type, slug?) -> writes settings file
- fetchMemory(projectSlug?) -> memory files from ~/.claude/projects/.../memory/
- saveMemoryAction(filename, content, projectSlug?) -> writes memory .md file
- deleteMemoryAction(filename, projectSlug?) -> deletes memory file
- fetchArchitecture(slug) -> reads .claude/architecture/ files
- globalSearch(query) -> searches projects, tasks, CLAUDE.md, memory, architecture
- fetchLogs(slug?) -> work log .md files from .claude/logs/

## Scanner (scanner.ts)
- scanProjects() -> reads ~/Projects dirs, detects type/git/claude/architecture/memory/settings
- getArchitectureFiles(slug) -> root .md files + features/ subdirectory
- getMemoryFiles(projectSlug?) -> parses frontmatter from memory .md files
- getProjectLogs(slug) -> .claude/logs/*.md sorted reverse
- getAllLogs() -> all project logs merged and sorted

## Memory Actions (memory-actions.ts)
- fetchMemorySessions(project?, limit) -> sessions with observation/prompt counts
- fetchMemoryObservations(filters?, limit) -> observations with session info (supports concept filter)
- fetchMemorySummaries(project?, limit) -> summaries with session info
- fetchMemoryStats() -> session/observation/summary/prompt counts + type breakdown
- searchMemory(query, project?) -> FTS5 search across observations + summaries
- fetchProjectMemorySettings(project) -> per-project injection config (limits, filters, model)
- saveProjectMemorySettings(project, settings) -> upsert project injection config
- fetchConceptStats(project?) -> concept tag frequency counts across observations

## Memory Compression (memory-compress.ts)
- callWithFallback(messages, maxTokens, primaryModel?) -> try primary model, fall back to Haiku
- compressObservation(tool, input, output, project, model?) -> compress with concept taxonomy + fallback
- compressTranscript(transcript, project, obsData?, deferred?, model?) -> extract structured summary (AI for 5+ obs, factual for fewer)
- extractDeferredWork(promptTexts) -> deterministic TODO/later/defer pattern extraction from prompts
- buildFactualSummary(obsData, deferred) -> deterministic summary from observation data (no AI)

## Memory Vector (memory-vector.ts)
- indexObservation(id, text, metadata) -> inserts into ChromaDB
- vectorSearch(query, project?, limit) -> semantic search via ChromaDB
- isChromaAvailable() -> health check

## Motion Components (motion.tsx)
- FadeIn({ children, delay, className }) -> fade-up animation on mount
- StaggerContainer({ children, className }) -> stagger children animation container
- StaggerItem({ children, className }) -> individual stagger item
- ScrollReveal({ children, className }) -> fade-up on scroll into viewport
- Parallax({ children, speed, className }) -> scroll-driven translateY parallax (respects prefers-reduced-motion)
- ScrollSlideIn({ children, from, className }) -> slide from left/right on scroll into viewport
- ScrollSpringUp({ children, className }) -> spring physics slide-up on scroll into viewport
- ScrollStaggerWave({ children, className }) -> scroll-triggered stagger with scale+translate wave
- WaveItem({ children, className }) -> individual wave item with scale+translate animation

## Instinct Actions (memory-actions.ts — instincts section)
- fetchInstincts(filters?) -> instincts with domain/project/enabled filters
- createInstinct(data) -> INSERT instinct with pattern, domain, confidence, scope
- updateInstinct(id, updates) -> update pattern, domain, confidence, enabled
- reinforceInstinct(id, observationId?) -> increase confidence +0.1, add source
- weakenInstinct(id) -> decrease confidence -0.1
- deleteInstinct(id) -> DELETE
- fetchInstinctStats(project?) -> total, enabled, high confidence counts + domain breakdown

## Instinct Manager (instinct-manager.tsx)
- InstinctManager({ instincts, onReinforce, onWeaken, onToggle, onDelete, onCreate }) -> CRUD UI with confidence bars

## Sprint Actions (sprint-actions.ts)
- fetchSprints(project?) -> sprints with story counts
- fetchSprint(id) -> sprint + stories with task details
- createSprint(name, project, taskIds) -> creates sprint + assigns stories
- startSprint(id) -> sets status to active
- completeSprint(id) -> sets status to completed
- claimStory(storyId, sessionId, filesToLock) -> claims with conflict check
- startStory(storyId) -> sets in_progress
- completeStory(storyId) -> marks done, unlocks files, completes task
- blockStory(storyId) -> marks blocked
- releaseStory(storyId) -> releases back to pending, unlocks
- updateStoryFiles(storyId, files) -> adds file locks with conflict check
- fetchSprintStats() -> active sprints, stories, locked file count

## Sprint Board (sprint-board.tsx)
- SprintBoard({ sprint, stories, onStart, onComplete }) -> sprint visualization with file locks

## Cookie Import (cookie-import.ts)
- detectBrowsers() -> list of available Chromium browsers on this machine
- importCookies(browser, domain) -> decrypted cookies for a domain from browser's cookie DB
- toPlaywrightCookies(cookies) -> format cookies for Playwright browser context injection
- getEncryptionKey(browser) -> reads AES key from macOS Keychain
- decryptValue(encryptedValue, key) -> decrypts v10 Chromium cookie values

## Memory Settings Panel (memory-settings-panel.tsx)
- MemorySettingsPanel({ project, initial, onSave }) -> configurable injection settings UI

## API Route (api/memory/route.ts)
- POST: session_start, prompt, observation (w/ project model config), summary (w/ transcript AI extraction), session_end, instinct_create, instinct_update, instinct_delete
- GET: inject (w/ project settings: type/concept filters, limits), search (FTS5 + vector), timeline, observations, stats, project_settings, instincts
