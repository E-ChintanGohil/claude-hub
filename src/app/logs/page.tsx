import { fetchLogs, fetchProjects } from "@/lib/actions";
import { LogsViewer } from "@/components/logs-viewer";

export default async function LogsPage() {
  const [logs, projects] = await Promise.all([
    fetchLogs(),
    fetchProjects(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-display">Work Logs</h1>
      <LogsViewer logs={logs} projects={projects} />
    </div>
  );
}
