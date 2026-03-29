import { fetchProjects, fetchTasks, fetchDeletedProjects } from "@/lib/actions";
import { Badge } from "@/components/ui/badge";
import { GitBranch, Brain, FileCode, Settings, Trash2 } from "lucide-react";
import Link from "next/link";
import { DeletedProjectCard } from "@/components/deleted-project-card";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/motion";

export default async function ProjectsPage() {
  const [projects, tasks, deletedProjects] = await Promise.all([
    fetchProjects(),
    fetchTasks(),
    fetchDeletedProjects(),
  ]);

  const taskCountsByProject = tasks.reduce((acc, t) => {
    acc[t.project_slug] = acc[t.project_slug] || { pending: 0, in_progress: 0, done: 0 };
    acc[t.project_slug][t.status]++;
    return acc;
  }, {} as Record<string, { pending: number; in_progress: number; done: number }>);

  // Split projects: those with tasks first, then alphabetical within each group
  const withTasks = projects.filter((p) => {
    const c = taskCountsByProject[p.slug];
    return c && (c.pending + c.in_progress + c.done) > 0;
  });
  const withoutTasks = projects.filter((p) => {
    const c = taskCountsByProject[p.slug];
    return !c || (c.pending + c.in_progress + c.done) === 0;
  });

  return (
    <div className="w-full space-y-8">
      <FadeIn>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-display">Projects</h1>
          <span className="text-sm text-muted-foreground">{projects.length} projects</span>
        </div>
      </FadeIn>

      {projects.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          <p className="text-sm">No projects found.</p>
          <p className="text-xs mt-1">Add a directory to ~/Projects to get started.</p>
        </div>
      ) : (
        <>
          {/* Projects with active tasks — highlighted */}
          {withTasks.length > 0 && (
            <div>
              <FadeIn delay={0.1}>
                <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground mb-4">
                  Active ({withTasks.length})
                </h2>
              </FadeIn>
              <StaggerContainer className="glass-card rounded-xl divide-y divide-border/40 px-3">
                {withTasks.map((project) => {
                  const counts = taskCountsByProject[project.slug] || { pending: 0, in_progress: 0, done: 0 };
                  return (
                    <StaggerItem key={project.slug}>
                      <ProjectRow project={project} counts={counts} />
                    </StaggerItem>
                  );
                })}
              </StaggerContainer>
            </div>
          )}

          {/* Projects without tasks */}
          {withoutTasks.length > 0 && (
            <div>
              <FadeIn delay={0.15}>
                <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground mb-4">
                  {withTasks.length > 0 ? `Inactive (${withoutTasks.length})` : `All Projects (${withoutTasks.length})`}
                </h2>
              </FadeIn>
              <StaggerContainer className="glass-card rounded-xl divide-y divide-border/40 px-3">
                {withoutTasks.map((project) => (
                  <StaggerItem key={project.slug}>
                    <ProjectRow project={project} counts={{ pending: 0, in_progress: 0, done: 0 }} />
                  </StaggerItem>
                ))}
              </StaggerContainer>
            </div>
          )}
        </>
      )}

      {deletedProjects.length > 0 && (
        <FadeIn delay={0.2}>
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Trash2 className="h-3.5 w-3.5 text-danger" />
              <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-danger">
                Deleted ({deletedProjects.length})
              </h2>
              <span className="text-xs text-muted-foreground">
                Folder no longer exists. Purge to remove leftover tasks.
              </span>
            </div>
            <div className="divide-y divide-border/60">
              {deletedProjects.map((dp) => (
                <DeletedProjectCard key={dp.slug} slug={dp.slug} taskCount={dp.taskCount} />
              ))}
            </div>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function ProjectRow({
  project,
  counts,
}: {
  project: { slug: string; name: string; type: string; hasGit: boolean; hasArchitecture: boolean; hasClaudeMd: boolean; hasSettings: boolean };
  counts: { pending: number; in_progress: number; done: number };
}) {
  const totalTasks = counts.pending + counts.in_progress + counts.done;
  const isMonorepo = project.type.includes(",");
  const subProjects = isMonorepo
    ? project.type.split(", ").map((s) => {
        const match = s.match(/^(.+?)\s*\((.+)\)$/);
        return match ? match[1] : s;
      })
    : null;

  return (
    <Link
      href={`/projects/${project.slug}`}
      className="flex items-start justify-between gap-4 py-3.5 -mx-3 px-3 rounded transition-colors hover:bg-accent/30 group hover-lift"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2.5">
          <span className={`h-2 w-2 rounded-full shrink-0 ${getTypeColor(project.type)}`} />
          <span className="font-medium group-hover:text-primary transition-colors truncate">
            {project.name}
          </span>
          {!isMonorepo && project.type !== "Unknown" && (
            <span className="text-xs text-muted-foreground/70 shrink-0">{project.type}</span>
          )}
        </div>

        {/* Monorepo sub-projects */}
        {subProjects && (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {subProjects.map((sub) => (
              <span key={sub} className="text-[11px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                {sub}
              </span>
            ))}
          </div>
        )}

        {/* Metadata indicators */}
        <div className="flex flex-wrap items-center gap-3 mt-1.5">
          {project.hasGit && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
              <GitBranch className="h-2.5 w-2.5" /> Git
            </span>
          )}
          {project.hasArchitecture && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
              <Brain className="h-2.5 w-2.5" /> Index
            </span>
          )}
          {project.hasClaudeMd && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
              <FileCode className="h-2.5 w-2.5" /> CLAUDE.md
            </span>
          )}
          {project.hasSettings && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
              <Settings className="h-2.5 w-2.5" /> Settings
            </span>
          )}
        </div>
      </div>

      {/* Task counts — right side (only shown when there are tasks) */}
      {totalTasks > 0 && (
        <div className="flex gap-2 shrink-0 mt-0.5">
          {counts.pending > 0 && (
            <span className="text-xs text-warning">{counts.pending} pending</span>
          )}
          {counts.in_progress > 0 && (
            <span className="text-xs text-info">{counts.in_progress} in progress</span>
          )}
          {counts.done > 0 && (
            <span className="text-xs text-success">{counts.done} done</span>
          )}
        </div>
      )}
    </Link>
  );
}

function getTypeColor(type: string): string {
  const t = type.toLowerCase();
  if (t.includes("next")) return "bg-sky-400";
  if (t.includes("react")) return "bg-cyan-400";
  if (t.includes("node")) return "bg-emerald-400";
  if (t.includes("python")) return "bg-amber-400";
  if (t.includes("go")) return "bg-blue-400";
  if (t.includes("rust")) return "bg-orange-400";
  if (t.includes("php") || t.includes("laravel")) return "bg-violet-400";
  return "bg-muted-foreground/30";
}
