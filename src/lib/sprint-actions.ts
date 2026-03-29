"use server";

import { getDb, type MemSprint, type MemSprintStory, type Task } from "./db";
import { revalidatePath } from "next/cache";

// --- Sprint CRUD ---

export async function fetchSprints(project?: string) {
  const db = getDb();
  const filter = project ? "WHERE project = ?" : "";
  const sprints = db.prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id) as total_stories,
      (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id AND status = 'done') as done_stories,
      (SELECT COUNT(*) FROM mem_sprint_stories WHERE sprint_id = s.id AND status IN ('claimed', 'in_progress')) as active_stories
    FROM mem_sprints s
    ${filter}
    ORDER BY s.created_at DESC
  `).all(...(project ? [project] : [])) as (MemSprint & {
    total_stories: number;
    done_stories: number;
    active_stories: number;
  })[];
  return sprints;
}

export async function fetchSprint(id: number) {
  const db = getDb();
  const sprint = db.prepare("SELECT * FROM mem_sprints WHERE id = ?").get(id) as MemSprint | undefined;
  if (!sprint) return null;

  const stories = db.prepare(`
    SELECT ss.*, t.title, t.description, t.priority, t.acceptance_criteria, t.project_slug
    FROM mem_sprint_stories ss
    JOIN tasks t ON ss.task_id = t.id
    WHERE ss.sprint_id = ?
    ORDER BY t.priority DESC, ss.id ASC
  `).all(id) as (MemSprintStory & {
    title: string;
    description: string;
    priority: string;
    acceptance_criteria: string;
    project_slug: string;
  })[];

  return { sprint, stories };
}

export async function createSprint(name: string, project: string, taskIds: number[]) {
  const db = getDb();

  const result = db.prepare(
    "INSERT INTO mem_sprints (name, project) VALUES (?, ?)"
  ).run(name, project);

  const sprintId = result.lastInsertRowid;

  const insertStory = db.prepare(
    "INSERT INTO mem_sprint_stories (sprint_id, task_id) VALUES (?, ?)"
  );

  for (const taskId of taskIds) {
    insertStory.run(sprintId, taskId);
  }

  revalidatePath("/sprints");
  return Number(sprintId);
}

export async function startSprint(id: number) {
  const db = getDb();
  db.prepare("UPDATE mem_sprints SET status = 'active' WHERE id = ?").run(id);
  revalidatePath("/sprints");
}

export async function completeSprint(id: number) {
  const db = getDb();
  db.prepare(
    "UPDATE mem_sprints SET status = 'completed', completed_at = datetime('now') WHERE id = ?"
  ).run(id);
  revalidatePath("/sprints");
}

// --- Story Assignment & File Locking ---

export async function claimStory(storyId: number, sessionId: string, filesToLock: string[] = []) {
  const db = getDb();

  const story = db.prepare("SELECT * FROM mem_sprint_stories WHERE id = ?").get(storyId) as MemSprintStory | undefined;
  if (!story) return { error: "Story not found" };
  if (story.status !== "pending") return { error: `Story already ${story.status}` };

  // Check for file conflicts
  const conflicts = checkFileConflicts(story.sprint_id, filesToLock);
  if (conflicts.length > 0) {
    return {
      error: "File conflicts detected",
      conflicts: conflicts.map((c) => ({
        file: c.file,
        locked_by: c.assigned_session,
        story_id: c.story_id,
      })),
    };
  }

  db.prepare(`
    UPDATE mem_sprint_stories
    SET assigned_session = ?, status = 'claimed', locked_files = ?, started_at = datetime('now')
    WHERE id = ?
  `).run(sessionId, JSON.stringify(filesToLock), storyId);

  revalidatePath("/sprints");
  return { claimed: true };
}

export async function startStory(storyId: number) {
  const db = getDb();
  db.prepare("UPDATE mem_sprint_stories SET status = 'in_progress' WHERE id = ?").run(storyId);
  revalidatePath("/sprints");
}

export async function completeStory(storyId: number) {
  const db = getDb();
  db.prepare(
    "UPDATE mem_sprint_stories SET status = 'done', locked_files = '[]', completed_at = datetime('now') WHERE id = ?"
  ).run(storyId);

  // Also mark the task as done
  const story = db.prepare("SELECT task_id FROM mem_sprint_stories WHERE id = ?").get(storyId) as { task_id: number } | undefined;
  if (story) {
    db.prepare("UPDATE tasks SET status = 'done', completed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(story.task_id);
  }

  revalidatePath("/sprints");
}

export async function blockStory(storyId: number, reason?: string) {
  const db = getDb();
  db.prepare("UPDATE mem_sprint_stories SET status = 'blocked' WHERE id = ?").run(storyId);
  revalidatePath("/sprints");
}

export async function releaseStory(storyId: number) {
  const db = getDb();
  db.prepare(
    "UPDATE mem_sprint_stories SET assigned_session = NULL, status = 'pending', locked_files = '[]', started_at = NULL WHERE id = ?"
  ).run(storyId);
  revalidatePath("/sprints");
}

export async function updateStoryFiles(storyId: number, files: string[]) {
  const db = getDb();

  // Check conflicts before updating
  const story = db.prepare("SELECT * FROM mem_sprint_stories WHERE id = ?").get(storyId) as MemSprintStory | undefined;
  if (!story) return { error: "Story not found" };

  const currentFiles: string[] = JSON.parse(story.locked_files);
  const newFiles = files.filter((f) => !currentFiles.includes(f));

  if (newFiles.length > 0) {
    const conflicts = checkFileConflicts(story.sprint_id, newFiles, storyId);
    if (conflicts.length > 0) {
      return {
        error: "File conflicts",
        conflicts: conflicts.map((c) => ({ file: c.file, locked_by: c.assigned_session })),
      };
    }
  }

  db.prepare("UPDATE mem_sprint_stories SET locked_files = ? WHERE id = ?")
    .run(JSON.stringify([...new Set([...currentFiles, ...files])]), storyId);

  revalidatePath("/sprints");
  return { updated: true };
}

// --- Conflict Detection ---

function checkFileConflicts(sprintId: number, files: string[], excludeStoryId?: number) {
  const db = getDb();

  const activeStories = db.prepare(`
    SELECT id as story_id, locked_files, assigned_session
    FROM mem_sprint_stories
    WHERE sprint_id = ? AND status IN ('claimed', 'in_progress') AND locked_files != '[]'
    ${excludeStoryId ? "AND id != ?" : ""}
  `).all(...(excludeStoryId ? [sprintId, excludeStoryId] : [sprintId])) as {
    story_id: number;
    locked_files: string;
    assigned_session: string;
  }[];

  const conflicts: { file: string; story_id: number; assigned_session: string }[] = [];

  for (const story of activeStories) {
    const storyFiles: string[] = JSON.parse(story.locked_files);
    for (const file of files) {
      if (storyFiles.includes(file)) {
        conflicts.push({
          file,
          story_id: story.story_id,
          assigned_session: story.assigned_session,
        });
      }
    }
  }

  return conflicts;
}

// --- Sprint Stats ---

export async function fetchSprintStats() {
  const db = getDb();
  const active = (db.prepare("SELECT COUNT(*) as c FROM mem_sprints WHERE status = 'active'").get() as { c: number }).c;
  const total = (db.prepare("SELECT COUNT(*) as c FROM mem_sprints").get() as { c: number }).c;
  const activeStories = (db.prepare("SELECT COUNT(*) as c FROM mem_sprint_stories WHERE status IN ('claimed', 'in_progress')").get() as { c: number }).c;
  const lockedFiles = db.prepare(`
    SELECT locked_files FROM mem_sprint_stories WHERE status IN ('claimed', 'in_progress') AND locked_files != '[]'
  `).all() as { locked_files: string }[];

  const allLocked = new Set<string>();
  for (const r of lockedFiles) {
    try {
      for (const f of JSON.parse(r.locked_files)) allLocked.add(f);
    } catch {}
  }

  return { active, total, activeStories, lockedFileCount: allLocked.size };
}
