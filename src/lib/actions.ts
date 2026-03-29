"use server";

import { getDb, type Task, type ActivityLog } from "./db";
import {
  scanProjects,
  getProjectClaudeMd,
  saveProjectClaudeMd,
  getProjectSettings,
  saveProjectSettings,
  getGlobalClaudeMd,
  saveGlobalClaudeMd,
  getGlobalSettings,
  saveGlobalSettings,
  getMemoryFiles,
  saveMemoryFile,
  deleteMemoryFile,
  getProjectLogs,
  getAllLogs,
  getArchitectureFiles,
  type ProjectInfo,
  type MemoryFile,
  type ArchitectureFile,
} from "./scanner";
import { revalidatePath } from "next/cache";

// ---- Projects ----

export async function fetchProjects(): Promise<ProjectInfo[]> {
  return scanProjects();
}

export async function fetchDeletedProjects(): Promise<{ slug: string; taskCount: number }[]> {
  const db = getDb();
  const activeProjects = scanProjects().map(p => p.slug);
  const projectsWithTasks = db.prepare(
    "SELECT DISTINCT project_slug FROM tasks"
  ).all() as { project_slug: string }[];

  return projectsWithTasks
    .filter(p => !activeProjects.includes(p.project_slug))
    .map(p => ({
      slug: p.project_slug,
      taskCount: (db.prepare("SELECT COUNT(*) as c FROM tasks WHERE project_slug = ?").get(p.project_slug) as { c: number }).c,
    }));
}

export async function getActiveProjectSlugs(): Promise<string[]> {
  return scanProjects().map(p => p.slug);
}

export async function purgeDeletedProject(slug: string): Promise<void> {
  const db = getDb();
  db.prepare("DELETE FROM activity_log WHERE project_slug = ?").run(slug);
  db.prepare("DELETE FROM tasks WHERE project_slug = ?").run(slug);
  revalidatePath("/", "layout");
}

// ---- Tasks ----

export async function fetchTasks(filters?: {
  project?: string;
  status?: string;
}): Promise<Task[]> {
  const db = getDb();
  let query = "SELECT * FROM tasks";
  const conditions: string[] = [];
  const params: string[] = [];

  if (filters?.project) {
    conditions.push("project_slug = ?");
    params.push(filters.project);
  }
  if (filters?.status) {
    conditions.push("status = ?");
    params.push(filters.status);
  }

  if (conditions.length) {
    query += " WHERE " + conditions.join(" AND ");
  }
  query += " ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 END, created_at DESC";

  return db.prepare(query).all(...params) as Task[];
}

export async function createTask(data: {
  project_slug: string;
  title: string;
  description?: string;
  priority?: string;
}): Promise<Task> {
  const db = getDb();
  const stmt = db.prepare(
    "INSERT INTO tasks (project_slug, title, description, priority) VALUES (?, ?, ?, ?)"
  );
  const result = stmt.run(
    data.project_slug,
    data.title,
    data.description || "",
    data.priority || "medium"
  );

  logActivity(data.project_slug, result.lastInsertRowid as number, "created", `Task created: ${data.title}`);
  revalidatePath("/", "layout");
  return db.prepare("SELECT * FROM tasks WHERE id = ?").get(result.lastInsertRowid) as Task;
}

export async function updateTask(
  id: number,
  data: Partial<Pick<Task, "title" | "description" | "status" | "priority">>
): Promise<Task> {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Task;
  if (!existing) throw new Error("Task not found");

  const updates: string[] = ["updated_at = datetime('now')"];
  const params: (string | number)[] = [];

  if (data.title !== undefined) { updates.push("title = ?"); params.push(data.title); }
  if (data.description !== undefined) { updates.push("description = ?"); params.push(data.description); }
  if (data.priority !== undefined) { updates.push("priority = ?"); params.push(data.priority); }
  if (data.status !== undefined) {
    updates.push("status = ?");
    params.push(data.status);
    if (data.status === "done") updates.push("completed_at = datetime('now')");
    else updates.push("completed_at = NULL");
  }

  params.push(id);
  db.prepare(`UPDATE tasks SET ${updates.join(", ")} WHERE id = ?`).run(...params);

  if (data.status && data.status !== existing.status) {
    logActivity(existing.project_slug, id, "status_changed", `${existing.title}: ${existing.status} → ${data.status}`);
  }

  revalidatePath("/", "layout");
  return db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Task;
}

export async function deleteTask(id: number): Promise<void> {
  const db = getDb();
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Task;
  if (task) {
    logActivity(task.project_slug, null, "deleted", `Task deleted: ${task.title}`);
  }
  db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
  revalidatePath("/", "layout");
}

// ---- Task Images ----

export async function uploadTaskImage(taskId: number, formData: FormData): Promise<string[]> {
  const fs = await import("fs");
  const path = await import("path");

  const db = getDb();
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId) as Task;
  if (!task) throw new Error("Task not found");

  const file = formData.get("file") as File;
  if (!file || !file.size) throw new Error("No file provided");

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "tasks", String(taskId));
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const ext = file.name.split(".").pop() || "png";
  const filename = `${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);

  const images: string[] = JSON.parse(task.images || "[]");
  images.push(filename);
  db.prepare("UPDATE tasks SET images = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(images), taskId);

  revalidatePath("/", "layout");
  return images;
}

export async function removeTaskImage(taskId: number, filename: string): Promise<string[]> {
  const fs = await import("fs");
  const path = await import("path");

  const db = getDb();
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId) as Task;
  if (!task) throw new Error("Task not found");

  const images: string[] = JSON.parse(task.images || "[]").filter((f: string) => f !== filename);
  db.prepare("UPDATE tasks SET images = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(images), taskId);

  const filePath = path.join(process.cwd(), "public", "uploads", "tasks", String(taskId), filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  revalidatePath("/", "layout");
  return images;
}

// ---- Activity Log ----

function logActivity(projectSlug: string | null, taskId: number | null, action: string, details: string) {
  const db = getDb();
  db.prepare(
    "INSERT INTO activity_log (project_slug, task_id, action, details) VALUES (?, ?, ?, ?)"
  ).run(projectSlug, taskId, action, details);
}

export async function fetchActivity(limit = 50): Promise<(ActivityLog & { task_title?: string })[]> {
  const db = getDb();
  return db.prepare(
    `SELECT a.*, t.title as task_title
     FROM activity_log a
     LEFT JOIN tasks t ON a.task_id = t.id
     ORDER BY a.created_at DESC LIMIT ?`
  ).all(limit) as (ActivityLog & { task_title?: string })[];
}

// ---- Task Stats ----

export async function fetchTaskStats(): Promise<{
  total: number;
  pending: number;
  in_progress: number;
  done: number;
  byProject: { project: string; pending: number; in_progress: number; done: number }[];
}> {
  const db = getDb();
  const activeSlugs = scanProjects().map(p => p.slug);

  if (activeSlugs.length === 0) {
    return { total: 0, pending: 0, in_progress: 0, done: 0, byProject: [] };
  }

  const placeholders = activeSlugs.map(() => "?").join(",");
  const whereActive = `WHERE project_slug IN (${placeholders})`;

  const total = (db.prepare(`SELECT COUNT(*) as c FROM tasks ${whereActive}`).get(...activeSlugs) as { c: number }).c;
  const pending = (db.prepare(`SELECT COUNT(*) as c FROM tasks ${whereActive} AND status = 'pending'`).get(...activeSlugs) as { c: number }).c;
  const inProgress = (db.prepare(`SELECT COUNT(*) as c FROM tasks ${whereActive} AND status = 'in_progress'`).get(...activeSlugs) as { c: number }).c;
  const done = (db.prepare(`SELECT COUNT(*) as c FROM tasks ${whereActive} AND status = 'done'`).get(...activeSlugs) as { c: number }).c;

  const byProject = db.prepare(`
    SELECT project_slug as project,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
      SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done
    FROM tasks ${whereActive} GROUP BY project_slug ORDER BY project_slug
  `).all(...activeSlugs) as { project: string; pending: number; in_progress: number; done: number }[];

  return { total, pending, in_progress: inProgress, done, byProject };
}

// ---- File Operations ----

export async function fetchClaudeMd(slug?: string): Promise<string> {
  return slug ? getProjectClaudeMd(slug) : getGlobalClaudeMd();
}

export async function saveClaudeMdAction(content: string, slug?: string): Promise<void> {
  if (slug) saveProjectClaudeMd(slug, content);
  else saveGlobalClaudeMd(content);
  revalidatePath("/", "layout");
}

export async function fetchSettings(slug?: string): Promise<{ settings: string; localSettings?: string }> {
  if (slug) return getProjectSettings(slug);
  return { settings: getGlobalSettings().settings };
}

export async function saveSettingsAction(content: string, type: "settings" | "local", slug?: string): Promise<void> {
  if (slug) saveProjectSettings(slug, type, content);
  else saveGlobalSettings(content);
  revalidatePath("/", "layout");
}

export async function fetchMemory(projectSlug?: string): Promise<MemoryFile[]> {
  return getMemoryFiles(projectSlug);
}

export async function saveMemoryAction(filename: string, content: string, projectSlug?: string): Promise<void> {
  saveMemoryFile(filename, content, projectSlug);
  revalidatePath("/", "layout");
}

export async function deleteMemoryAction(filename: string, projectSlug?: string): Promise<void> {
  deleteMemoryFile(filename, projectSlug);
  revalidatePath("/", "layout");
}

export async function fetchArchitecture(slug: string): Promise<ArchitectureFile[]> {
  return getArchitectureFiles(slug);
}

// ---- Global Search ----

export type SearchResult = {
  category: "project" | "task" | "claude-md" | "memory" | "architecture";
  title: string;
  subtitle: string;
  href: string;
};

export async function globalSearch(query: string): Promise<SearchResult[]> {
  if (!query || query.length < 2) return [];

  const q = query.toLowerCase();
  const results: SearchResult[] = [];
  const projects = scanProjects();
  const db = getDb();

  // Search projects
  for (const p of projects) {
    if (p.name.toLowerCase().includes(q) || p.type.toLowerCase().includes(q)) {
      results.push({
        category: "project",
        title: p.name,
        subtitle: p.type,
        href: `/projects/${p.slug}`,
      });
    }
  }

  // Search tasks
  const tasks = db
    .prepare("SELECT * FROM tasks WHERE lower(title) LIKE ? OR lower(description) LIKE ? ORDER BY created_at DESC LIMIT 20")
    .all(`%${q}%`, `%${q}%`) as Task[];
  for (const t of tasks) {
    results.push({
      category: "task",
      title: t.title,
      subtitle: `${t.project_slug} - ${t.status}`,
      href: `/projects/${t.project_slug}?tab=tasks`,
    });
  }

  // Search CLAUDE.md content per project
  for (const p of projects) {
    const content = getProjectClaudeMd(p.slug);
    if (content && content.toLowerCase().includes(q)) {
      const line = content.split("\n").find((l) => l.toLowerCase().includes(q));
      results.push({
        category: "claude-md",
        title: `${p.name} / CLAUDE.md`,
        subtitle: line?.trim().slice(0, 80) || "Match in content",
        href: `/projects/${p.slug}?tab=claude-md`,
      });
    }
  }

  // Search memory files per project
  for (const p of projects) {
    const memories = getMemoryFiles(p.slug);
    for (const m of memories) {
      if (m.name.toLowerCase().includes(q) || m.content.toLowerCase().includes(q)) {
        results.push({
          category: "memory",
          title: m.name,
          subtitle: `${p.name} - ${m.type}`,
          href: `/projects/${p.slug}?tab=memory`,
        });
      }
    }
  }

  // Search architecture files per project
  for (const p of projects) {
    const archFiles = getArchitectureFiles(p.slug);
    for (const f of archFiles) {
      if (f.name.toLowerCase().includes(q) || f.content.toLowerCase().includes(q)) {
        const line = f.content.split("\n").find((l) => l.toLowerCase().includes(q));
        results.push({
          category: "architecture",
          title: `${p.name} / ${f.relativePath}`,
          subtitle: line?.trim().slice(0, 80) || "Match in content",
          href: `/projects/${p.slug}?tab=architecture`,
        });
      }
    }
  }

  return results.slice(0, 30);
}

export async function fetchLogs(slug?: string): Promise<{ project?: string; date: string; content: string }[]> {
  if (slug) return getProjectLogs(slug);
  return getAllLogs();
}
