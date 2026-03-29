"use client";

import { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  Plus,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Edit,
  Filter,
  ImageIcon,
  Upload,
  X,
} from "lucide-react";
import { motion } from "framer-motion";

import type { Task } from "@/lib/db";
import type { ProjectInfo } from "@/lib/scanner";
import { createTask, updateTask, deleteTask, uploadTaskImage, removeTaskImage } from "@/lib/actions";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SearchableSelect } from "@/components/searchable-select";

const STATUSES = [
  { value: "pending" as const, label: "Pending" },
  { value: "in_progress" as const, label: "In Progress" },
  { value: "done" as const, label: "Done" },
];

const PRIORITIES = [
  { value: "urgent" as const, label: "Urgent", color: "bg-danger/10 text-danger" },
  { value: "high" as const, label: "High", color: "bg-warning/10 text-warning" },
  { value: "medium" as const, label: "Medium", color: "bg-info/10 text-info" },
  { value: "low" as const, label: "Low", color: "bg-muted text-muted-foreground" },
];

function getPriorityColor(priority: string) {
  return PRIORITIES.find((p) => p.value === priority)?.color ?? PRIORITIES[2].color;
}

function getPriorityLabel(priority: string) {
  return PRIORITIES.find((p) => p.value === priority)?.label ?? priority;
}

type TaskFormData = {
  title: string;
  description: string;
  project_slug: string;
  priority: string;
};

const emptyForm: TaskFormData = {
  title: "",
  description: "",
  project_slug: "",
  priority: "medium",
};

export function TaskBoard({
  tasks,
  projects,
  defaultProject,
}: {
  tasks: Task[];
  projects: ProjectInfo[];
  defaultProject?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [projectFilter, setProjectFilter] = useState(defaultProject || "all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const [newOpen, setNewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskFormData>(emptyForm);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [flashingTasks, setFlashingTasks] = useState<Set<number>>(new Set());

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (projectFilter !== "all" && t.project_slug !== projectFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [tasks, projectFilter, priorityFilter]);

  const columns = useMemo(() => {
    return STATUSES.map((s) => ({
      ...s,
      tasks: filtered.filter((t) => t.status === s.value),
    }));
  }, [filtered]);

  function openNew() {
    setForm({ ...emptyForm, project_slug: defaultProject || projects[0]?.slug || "" });
    setNewOpen(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description,
      project_slug: task.project_slug,
      priority: task.priority,
    });
    setEditOpen(true);
  }

  function handleCreate() {
    if (!form.title.trim() || !form.project_slug) return;
    startTransition(async () => {
      try {
        await createTask({
          project_slug: form.project_slug,
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          priority: form.priority,
        });
        setNewOpen(false);
        toast.success(`Created "${form.title.trim()}"`);
        router.refresh();
      } catch {
        toast.error("Failed to create task");
      }
    });
  }

  function handleUpdate() {
    if (!editingTask || !form.title.trim()) return;
    startTransition(async () => {
      try {
        await updateTask(editingTask.id, {
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority as Task["priority"],
        });
        setEditOpen(false);
        setEditingTask(null);
        toast.success(`Updated "${form.title.trim()}"`);
        router.refresh();
      } catch {
        toast.error("Failed to update task");
      }
    });
  }

  function handleDelete() {
    if (!editingTask) return;
    if (!confirm(`Delete "${editingTask.title}"?\n\nThis will permanently remove the task and its images. This can't be undone.`)) return;
    startTransition(async () => {
      try {
        await deleteTask(editingTask.id);
        setEditOpen(false);
        setEditingTask(null);
        toast.success(`Deleted "${editingTask.title}"`);
        router.refresh();
      } catch {
        toast.error("Failed to delete task");
      }
    });
  }

  function flashTask(taskId: number) {
    setFlashingTasks((prev) => new Set(prev).add(taskId));
    setTimeout(() => {
      setFlashingTasks((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }, 800);
  }

  function moveTask(task: Task, direction: "forward" | "back") {
    const order: Task["status"][] = ["pending", "in_progress", "done"];
    const idx = order.indexOf(task.status);
    const next = direction === "forward" ? order[idx + 1] : order[idx - 1];
    if (!next) return;
    const statusLabel = STATUSES.find((s) => s.value === next)?.label || next;
    startTransition(async () => {
      try {
        await updateTask(task.id, { status: next });
        flashTask(task.id);
        toast.success(`Moved to ${statusLabel}`);
        router.refresh();
      } catch {
        toast.error("Failed to move task");
      }
    });
  }

  function handleDragStart(e: React.DragEvent, task: Task) {
    e.dataTransfer.setData("text/plain", String(task.id));
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent, status: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverColumn !== status) setDragOverColumn(status);
  }

  function handleDragLeave(e: React.DragEvent) {
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setDragOverColumn(null);
    }
  }

  function handleDrop(e: React.DragEvent, targetStatus: Task["status"]) {
    e.preventDefault();
    setDragOverColumn(null);
    const taskId = Number(e.dataTransfer.getData("text/plain"));
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === targetStatus) return;
    const statusLabel = STATUSES.find((s) => s.value === targetStatus)?.label || targetStatus;
    startTransition(async () => {
      try {
        await updateTask(taskId, { status: targetStatus });
        flashTask(taskId);
        toast.success(`Moved to ${statusLabel}`);
        router.refresh();
      } catch {
        toast.error("Failed to move task");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Filter className="size-4 text-muted-foreground" />
          <SearchableSelect
            className="w-[180px]"
            value={projectFilter}
            onChange={setProjectFilter}
            placeholder="All Projects"
            options={[
              { value: "all", label: "All Projects" },
              ...projects.map((p) => ({ value: p.slug, label: p.name })),
            ]}
          />
          <SearchableSelect
            className="w-[140px]"
            value={priorityFilter}
            onChange={setPriorityFilter}
            placeholder="All Priorities"
            options={[
              { value: "all", label: "All Priorities" },
              ...PRIORITIES.map((p) => ({ value: p.value, label: p.label })),
            ]}
          />
        </div>

        <Button onClick={openNew} size="default">
          <Plus className="size-4" />
          New Task
        </Button>
      </div>

      {/* Columns — equal width, content scrolls within */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {columns.map((col) => {
          const isEmpty = col.tasks.length === 0;
          const emptyHints: Record<string, string> = {
            pending: "New tasks appear here",
            in_progress: "Drag a task here to start working on it",
            done: "Completed tasks will show up here",
          };
          return (
            <div
              key={col.value}
              className={`flex flex-col gap-3 min-w-0 transition-colors rounded-lg ${
                dragOverColumn === col.value ? "bg-muted/50" : ""
              }`}
              onDragOver={(e) => handleDragOver(e, col.value)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.value)}
            >
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium">{col.label}</h2>
                {col.tasks.length > 0 && (
                  <Badge variant="secondary" className="tabular-nums">
                    {col.tasks.length}
                  </Badge>
                )}
              </div>

              <ScrollArea className="h-[calc(100vh-240px)] min-h-[300px] md:h-[calc(100vh-240px)]">
                <div className="flex flex-col gap-2 pr-2">
                  {isEmpty && (
                    <p className={`py-8 text-center text-xs border-2 border-dashed rounded-lg ${
                      dragOverColumn === col.value
                        ? "border-success/30 text-success/60"
                        : "border-border/50 text-muted-foreground/50"
                    }`}>
                      {dragOverColumn === col.value ? "Drop here" : emptyHints[col.value]}
                    </p>
                  )}
                  {col.tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      projects={projects}
                      onEdit={() => openEdit(task)}
                      onMove={(dir) => moveTask(task, dir)}
                      onDragStart={(e) => handleDragStart(e, task)}
                      disabled={isPending}
                      isFlashing={flashingTasks.has(task.id)}
                    />
                  ))}
                </div>
              </ScrollArea>
            </div>
          );
        })}
      </div>

      {/* New Task Dialog */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Task</DialogTitle>
            <DialogDescription>
              Create a new task and assign it to a project.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleCreate(); }}>
            <TaskForm
              form={form}
              setForm={setForm}
              projects={projects}
            />
            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending || !form.title.trim() || !form.project_slug}
              >
                {isPending ? "Creating..." : "Create Task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Task Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>
              Update the task details or delete it.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleUpdate(); }}>
            <TaskForm
              form={form}
              setForm={setForm}
              projects={projects}
            />

            {editingTask && (
              <TaskImages
                taskId={editingTask.id}
                images={JSON.parse(editingTask.images || "[]")}
                onUpdate={(imgs) => {
                  setEditingTask({ ...editingTask, images: JSON.stringify(imgs) });
                  router.refresh();
                }}
              />
            )}

            <DialogFooter className="sm:justify-between">
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isPending}
              >
                <Trash2 className="size-4" />
                {isPending ? "Deleting..." : "Delete"}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !form.title.trim()}
              >
                {isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TaskForm({
  form,
  setForm,
  projects,
}: {
  form: TaskFormData;
  setForm: (f: TaskFormData) => void;
  projects: ProjectInfo[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="task-title" className="text-sm font-medium">
          Title
        </label>
        <Input
          id="task-title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Task title"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="task-desc" className="text-sm font-medium">
          Description
        </label>
        <Textarea
          id="task-desc"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Optional description"
          rows={3}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Project</label>
          <SearchableSelect
            value={form.project_slug}
            onChange={(val) => setForm({ ...form, project_slug: val })}
            placeholder="Select project"
            options={projects.map((p) => ({ value: p.slug, label: p.name }))}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Priority</label>
          <SearchableSelect
            value={form.priority}
            onChange={(val) => setForm({ ...form, priority: val })}
            placeholder="Priority"
            options={PRIORITIES.map((p) => ({ value: p.value, label: p.label }))}
          />
        </div>
      </div>
    </div>
  );
}

function TaskCard({
  task,
  projects,
  onEdit,
  onMove,
  onDragStart,
  disabled,
  isFlashing,
}: {
  task: Task;
  projects: ProjectInfo[];
  onEdit: () => void;
  onMove: (dir: "forward" | "back") => void;
  onDragStart: (e: React.DragEvent) => void;
  disabled: boolean;
  isFlashing?: boolean;
}) {
  const projectName =
    projects.find((p) => p.slug === task.project_slug)?.name ?? task.project_slug;

  const canMoveBack = task.status !== "pending";
  const canMoveForward = task.status !== "done";

  return (
    <motion.div
      whileHover={{ scale: 1.02, boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
    <Card
      draggable
      onDragStart={onDragStart}
      className={`glass-card-interactive cursor-grab active:cursor-grabbing transition-colors hover:bg-muted/50 data-[dragging]:opacity-50 focus-visible:ring-2 focus-visible:ring-ring outline-none${isFlashing ? (task.status === "done" ? " status-flash" : " status-highlight") : ""}`}
      onClick={onEdit}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onEdit(); } }}
      tabIndex={0}
      role="button"
      aria-label={`Task: ${task.title}`}
    >
      <CardHeader className="pb-0">
        <CardTitle className="flex items-start justify-between gap-2">
          <span className="line-clamp-2 font-semibold">{task.title}</span>
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${getPriorityColor(task.priority)}`}
          >
            {getPriorityLabel(task.priority)}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <span className="inline-flex w-fit items-center text-[11px] text-success bg-success/10 px-2 py-0.5 rounded-full">
          {projectName}
        </span>

        {task.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground/80">
            {task.description}
          </p>
        )}

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground">
              {formatDistanceToNow(new Date(task.created_at + "Z"), {
                addSuffix: true,
              })}
            </span>
            {JSON.parse(task.images || "[]").length > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <ImageIcon className="size-3" />
                {JSON.parse(task.images || "[]").length}
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {canMoveBack && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onMove("back")}
                disabled={disabled}
                aria-label="Move to previous status"
              >
                <ArrowLeft className="size-3" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onEdit}
              disabled={disabled}
              aria-label="Edit task"
            >
              <Edit className="size-3" />
            </Button>
            {canMoveForward && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onMove("forward")}
                disabled={disabled}
                aria-label="Move to next status"
              >
                <ArrowRight className="size-3" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
    </motion.div>
  );
}

function TaskImages({
  taskId,
  images,
  onUpdate,
}: {
  taskId: number;
  images: string[];
  onUpdate: (images: string[]) => void;
}) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      toast.warning("Image must be under 5MB");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const updated = await uploadTaskImage(taskId, formData);
      onUpdate(updated);
      toast.success("Image uploaded");
    } catch {
      toast.error("Failed to upload image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemove = async (filename: string) => {
    try {
      const updated = await removeTaskImage(taskId, filename);
      onUpdate(updated);
      toast.success("Image removed");
    } catch {
      toast.error("Failed to remove image");
    }
  };

  return (
    <div className="flex flex-col gap-2 py-3">
      <label className="text-sm font-medium">Images</label>

      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {images.map((img) => (
            <div key={img} className="relative group rounded-md overflow-hidden border border-border">
              <img
                src={`/uploads/tasks/${taskId}/${img}`}
                alt=""
                className="w-full h-20 object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemove(img)}
                className="absolute top-1 right-1 bg-foreground/70 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="size-3 text-background" />
              </button>
            </div>
          ))}
        </div>
      )}

      <label className={`flex items-center justify-center gap-2 py-3 rounded-md border border-dashed border-border text-sm text-muted-foreground cursor-pointer hover:border-border hover:bg-muted transition-colors ${uploading ? "opacity-50 pointer-events-none" : ""}`}>
        <Upload className="size-4" />
        {uploading ? "Uploading..." : "Upload image"}
        <input
          type="file"
          accept="image/*"
          onChange={handleUpload}
          className="hidden"
          disabled={uploading}
        />
      </label>
    </div>
  );
}
