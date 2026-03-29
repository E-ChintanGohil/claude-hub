import { LiveWrapper } from "@/components/live-wrapper";
import { TypePieChart } from "@/components/charts";
import {
  fetchMemoryStats,
  fetchMemoryObservations,
  fetchMemorySessions,
  fetchMemorySummaries,
  fetchConceptStats,
} from "@/lib/memory-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import {
  Brain,
  Eye,
  Clock,
  Sparkles,
  Tag,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { ProjectFilter } from "@/components/project-filter";
import { FadeIn, StaggerContainer, StaggerItem, Parallax, ScrollStaggerWave, WaveItem } from "@/components/motion";

const typeColors: Record<string, string> = {
  decision: "text-warning",
  bugfix: "text-danger",
  feature: "text-success",
  refactor: "text-info",
  discovery: "text-info",
  change: "text-primary",
  investigation: "text-warning",
};

const conceptColors: Record<string, string> = {
  "how-it-works": "text-info",
  "why-it-exists": "text-success",
  "what-changed": "text-primary",
  "problem-solution": "text-warning",
  "gotcha": "text-danger",
  "pattern": "text-info",
  "trade-off": "text-warning",
};

function getProjects(): string[] {
  const db = getDb();
  const rows = db.prepare(
    "SELECT DISTINCT project FROM mem_sessions ORDER BY project"
  ).all() as { project: string }[];
  return rows.map((r) => r.project);
}

export default async function MemoryPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; concept?: string }>;
}) {
  const params = await searchParams;
  const project = params.project || undefined;
  const concept = params.concept || undefined;
  const projects = getProjects();

  const filters: { project?: string; concept?: string } = {};
  if (project) filters.project = project;
  if (concept) filters.concept = concept;

  const [stats, sessions, observations, summaries, conceptStats] = await Promise.all([
    fetchMemoryStats(),
    fetchMemorySessions(project, 10),
    fetchMemoryObservations(Object.keys(filters).length > 0 ? filters : undefined, 30),
    fetchMemorySummaries(project, 5),
    fetchConceptStats(project),
  ]);

  return (
    <LiveWrapper project={project}>
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display">Memory</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {project
            ? `Observations and sessions for ${project}`
            : "Persistent observations, decisions, and session context across all projects."}
        </p>
      </div>

      {/* Project Filter */}
      <ProjectFilter projects={projects} current={project} basePath="/memory" />

      {/* Stats */}
      <Parallax speed={0.15}>
        <StaggerContainer className="flex flex-wrap items-baseline gap-x-10 gap-y-4 pb-8 border-b border-border">
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{stats.sessions}</span>
            <span className="text-sm text-muted-foreground">sessions</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{stats.observations}</span>
            <span className="text-sm text-muted-foreground">observations</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{stats.summaries}</span>
            <span className="text-sm text-muted-foreground">summaries</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{stats.prompts}</span>
            <span className="text-sm text-muted-foreground">prompts</span>
          </StaggerItem>
        </StaggerContainer>
      </Parallax>

      {/* Type Breakdown */}
      {stats.typeBreakdown.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">Types</span>
          {stats.typeBreakdown.map((t) => (
            <Badge key={t.type} variant="secondary" className="gap-1">
              <span className={typeColors[t.type] || "text-muted-foreground"}>
                {t.type}
              </span>
              <span className="text-muted-foreground">{t.count}</span>
            </Badge>
          ))}
        </div>
      )}

      {/* Concept Filter */}
      {conceptStats.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-1">
            <Tag className="h-3 w-3" />
            Concepts
          </span>
          <a
            href={project ? `/memory?project=${project}` : "/memory"}
            className={`text-xs px-2 py-0.5 rounded-full transition-colors ${
              !concept ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            All
          </a>
          {conceptStats.map((c) => (
            <a
              key={c.concept}
              href={`/memory?${project ? `project=${project}&` : ""}concept=${c.concept}`}
              className={`text-xs px-2 py-0.5 rounded-full transition-colors ${
                concept === c.concept
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              <span className={conceptColors[c.concept] || ""}>
                {c.concept}
              </span>
              <span className="ml-1 opacity-60">{c.count}</span>
            </a>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Sessions */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Recent Sessions
          </h2>
          {sessions.length === 0 ? (
            <Card>
              <CardContent className="pt-4 pb-4 text-center text-muted-foreground text-sm">
                {project
                  ? `No sessions for ${project} yet.`
                  : "Memory builds as you work. Sessions appear here automatically."}
              </CardContent>
            </Card>
          ) : (
            sessions.map((s) => (
              <Card key={s.id} className="glass-card hover:bg-muted/50 transition-colors hover-lift">
                <CardContent className="pt-3 pb-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-foreground">
                      {s.project}
                    </span>
                    <Badge variant={s.status === "active" ? "default" : "secondary"}>
                      {s.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>{s.observation_count} observations</span>
                    <span>{s.prompt_count} prompts</span>
                    <span>
                      {formatDistanceToNow(new Date(s.last_activity_at + "Z"), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Recent Summaries */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Brain className="h-4 w-4 text-muted-foreground" />
            Session Summaries
          </h2>
          {summaries.length === 0 ? (
            <Card>
              <CardContent className="pt-4 pb-4 text-center text-muted-foreground text-sm">
                {project
                  ? `No summaries for ${project} yet.`
                  : "Summaries appear when sessions complete."}
              </CardContent>
            </Card>
          ) : (
            summaries.map((s) => (
              <Card key={s.id} className="glass-card hover:bg-muted/50 transition-colors hover-lift">
                <CardContent className="pt-3 pb-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{s.project}</span>
                      {(s.summary_source === "ai_structured" || s.summary_source === "ai_transcript") && (
                        <Badge variant="outline" className="text-[10px] gap-0.5 py-0 h-4">
                          <Sparkles className="h-2.5 w-2.5" />
                          AI
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground/60">
                      {formatDistanceToNow(new Date(s.created_at + "Z"), { addSuffix: true })}
                    </span>
                  </div>
                  {s.request && (
                    <p className="text-sm text-foreground/80 line-clamp-2">
                      {s.request}
                    </p>
                  )}
                  {s.what_changed && (
                    <p className="text-xs text-primary/70 line-clamp-1">
                      Changed: {s.what_changed}
                    </p>
                  )}
                  {s.decisions && (
                    <p className="text-xs text-warning/70 line-clamp-1">
                      Decisions: {s.decisions}
                    </p>
                  )}
                  {s.discovered && (
                    <p className="text-xs text-info/70 line-clamp-1">
                      Discovered: {s.discovered}
                    </p>
                  )}
                  {s.blocked_or_incomplete && (
                    <p className="text-xs text-danger/70 line-clamp-1">
                      Blocked: {s.blocked_or_incomplete}
                    </p>
                  )}
                  {s.deferred_work && (
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      Deferred: {s.deferred_work}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Recent Observations */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Eye className="h-4 w-4 text-muted-foreground" />
          Recent Observations
          {concept && (
            <Badge variant="outline" className="text-xs font-normal">
              {concept}
            </Badge>
          )}
        </h2>
        {observations.length === 0 ? (
          <Card>
            <CardContent className="pt-4 pb-4 text-center text-muted-foreground text-sm">
              {concept
                ? `No observations with concept "${concept}" found.`
                : project
                  ? `No observations for ${project} yet.`
                  : "Observations surface as you work with Claude Code."}
            </CardContent>
          </Card>
        ) : (
          <ScrollStaggerWave className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {observations.map((o) => {
              const concepts: string[] = (() => {
                try { return JSON.parse(o.concepts); } catch { return []; }
              })();
              return (
                <WaveItem key={o.id}>
                  <Card
                    className="glass-card hover:bg-muted/50 transition-colors hover-lift"
                    size="sm"
                  >
                    <CardContent className="pt-3 pb-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-medium ${typeColors[o.type] || "text-muted-foreground"}`}>
                          {o.type}
                        </span>
                        <span className="text-[10px] text-muted-foreground/60">{o.tool_name}</span>
                      </div>
                      <p className="text-sm text-foreground line-clamp-1">
                        {o.title || o.tool_name}
                      </p>
                      {o.narrative && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {o.narrative}
                        </p>
                      )}
                      {concepts.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {concepts.map((c) => (
                            <span
                              key={c}
                              className={`text-[10px] px-1.5 py-0 rounded-full bg-muted/50 ${conceptColors[c] || "text-muted-foreground"}`}
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[10px] text-muted-foreground/60">{o.project}</span>
                        <span className="text-[10px] text-muted-foreground/60">
                          {formatDistanceToNow(new Date(o.created_at + "Z"), { addSuffix: true })}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </WaveItem>
              );
            })}
          </ScrollStaggerWave>
        )}
      </div>

      {/* Type Distribution Chart */}
      {stats.typeBreakdown.length > 0 && (
        <TypePieChart data={stats.typeBreakdown} />
      )}
    </div>
    </LiveWrapper>
  );
}
