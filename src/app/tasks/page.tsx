import { fetchTasks, fetchProjects } from "@/lib/actions";
import { TaskBoard } from "@/components/task-board";
import { LiveWrapper } from "@/components/live-wrapper";

export default async function TasksPage() {
  const [tasks, projects] = await Promise.all([
    fetchTasks(),
    fetchProjects(),
  ]);

  const activeSlugs = new Set(projects.map(p => p.slug));
  const activeTasks = tasks.filter(t => activeSlugs.has(t.project_slug));

  return (
    <LiveWrapper>
      <div className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-display">Task Board</h1>
        <TaskBoard tasks={activeTasks} projects={projects} />
      </div>
    </LiveWrapper>
  );
}
