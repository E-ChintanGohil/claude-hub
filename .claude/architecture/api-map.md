# API Map

## Memory API — /api/memory

### POST /api/memory
Body: { action, ...payload }

- action: "session_start" -> { claude_session_id, project } -> creates/returns session
- action: "prompt" -> { claude_session_id, project, prompt_text } -> increments counter, stores prompt (strips <private> tags)
- action: "observation" -> { claude_session_id, project, tool_name, title?, narrative?, facts?, type?, ... } -> stores observation, kicks off compression (reads project model config) + ChromaDB indexing
- action: "summary" -> { claude_session_id, project, request?, transcript?, observations_data? } -> stores summary; builds observation data from DB if not provided, extracts deferred work from prompts, runs AI extraction for 5+ obs sessions (summary_source=ai_structured), factual for fewer
- action: "session_end" -> { claude_session_id } -> marks session completed
- action: "instinct_create" -> { pattern, domain, confidence?, project?, is_global?, source_observations? } -> creates instinct
- action: "instinct_update" -> { id, pattern?, domain?, confidence?, enabled?, source_observations? } -> updates instinct
- action: "instinct_delete" -> { id } -> deletes instinct
- action: "sprint_create" -> { name, project, task_ids } -> creates sprint with stories
- action: "sprint_start" -> { id } -> activates sprint
- action: "sprint_complete" -> { id } -> completes sprint
- action: "story_claim" -> { story_id, session_id, lock_files? } -> claims story with file locks (409 on conflict)
- action: "story_start" -> { story_id } -> sets in_progress
- action: "story_complete" -> { story_id } -> marks done, unlocks files
- action: "story_release" -> { story_id } -> releases back to pending
- action: "story_lock_files" -> { story_id, files } -> adds file locks (409 on conflict)

### GET /api/memory?action=...
- action=inject&project=X&limit=N -> observations + summaries filtered by project settings (type_filters, concept_filters, observation_limit, session_range, include_summary); optional token_estimate if show_token_cost enabled
- action=session_observations&session_id=X -> aggregated observation data for a session (titles, files_read, files_modified, concepts, types, observation_count)
- action=search&q=X&project=X&limit=N -> FTS5 + ChromaDB hybrid search, merged/deduped results
- action=timeline&id=X&range=N -> observations around a given ID in same session
- action=observations&ids=1,2,3 -> full observation details by IDs
- action=stats&project=X -> counts + type breakdown
- action=project_settings&project=X -> per-project memory injection settings
- action=instincts&project=X&domain=X -> list instincts with stats
- action=context_health&session_id=X -> session depth, status (HEALTHY/WARMING/HOT/CRITICAL), active files, recommendation
- action=cookies&browser=X&domain=X -> import decrypted cookies from Chromium browser for Playwright injection
- action=sprints&project=X -> list sprints with story counts
- action=sprint&id=X -> sprint detail with stories, assignments, locked files

## MCP Server — mcp-server.ts (stdio)
- task_list(project?, status?) -> filtered task list
- task_create(project, title, description?, priority?) -> creates task
- task_update(id, status?, title?, description?, priority?) -> updates task
- task_delete(id) -> deletes task
- task_stats() -> total/pending/in_progress/done + by project
- memory_search(query, project?, concept?, limit?) -> FTS5 search with concept filter
- memory_inject(project, limit?) -> context from previous sessions, respects per-project settings (type/concept filters, limits, model)
- memory_stats() -> session/observation/summary/prompt counts + type breakdown
- instinct_status(project?, domain?) -> list instincts with confidence bars, domain stats
- sprint_status(project?, sprint_id?) -> sprint progress, story assignments, file locks
- sprint_claim(story_id, session_id, lock_files?) -> claim story with conflict detection
- sprint_release(story_id) -> release story, unlock files
