import { getDb } from "@/lib/db";
import { fetchTaskStats } from "@/lib/actions";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LiveWrapper } from "@/components/live-wrapper";
import { DailyBarChart, TypePieChart } from "@/components/charts";
import {
  BarChart3,
  Calendar,
  FolderOpen,
  Tag,
  Lightbulb,
} from "lucide-react";
import { formatDistanceToNow, subDays, format } from "date-fns";
import { ProjectFilter } from "@/components/project-filter";
import { FadeIn, StaggerContainer, StaggerItem, ScrollReveal, Parallax, ScrollSpringUp } from "@/components/motion";

function getProjects(): string[] {
  const db = getDb();
  const rows = db.prepare(
    "SELECT DISTINCT project FROM mem_sessions ORDER BY project"
  ).all() as { project: string }[];
  return rows.map((r) => r.project);
}

function getWeeklyConceptBreakdown(weekAgo: string, project?: string) {
  const db = getDb();
  const pFilter = project ? "AND project = ?" : "";
  const pParams = project ? [weekAgo, project] : [weekAgo];
  const rows = db.prepare(`
    SELECT concepts FROM mem_observations WHERE created_at >= ? ${pFilter} AND concepts != '[]'
  `).all(...pParams) as { concepts: string }[];

  const counts: Record<string, number> = {};
  for (const row of rows) {
    try {
      const concepts = JSON.parse(row.concepts) as string[];
      for (const c of concepts) counts[c] = (counts[c] || 0) + 1;
    } catch {}
  }
  return Object.entries(counts)
    .map(([concept, count]) => ({ concept, count }))
    .sort((a, b) => b.count - a.count);
}

function getWeeklyInstinctStats(weekAgo: string, project?: string) {
  const db = getDb();
  try {
    const filter = project ? "WHERE (project = ? OR is_global = 1) AND created_at >= ?" : "WHERE created_at >= ?";
    const params = project ? [project, weekAgo] : [weekAgo];
    const newInstincts = (db.prepare(`SELECT COUNT(*) as c FROM mem_instincts ${filter}`).get(...params) as { c: number }).c;
    const totalInstincts = (db.prepare("SELECT COUNT(*) as c FROM mem_instincts").get() as { c: number }).c;
    const highConf = (db.prepare("SELECT COUNT(*) as c FROM mem_instincts WHERE confidence >= 0.7").get() as { c: number }).c;
    return { newInstincts, totalInstincts, highConf };
  } catch {
    return { newInstincts: 0, totalInstincts: 0, highConf: 0 };
  }
}

async function getWeeklyData(project?: string) {
  const db = getDb();
  const weekAgo = format(subDays(new Date(), 7), "yyyy-MM-dd");
  const pFilter = project ? "AND project = ?" : "";
  const pParams = project ? [weekAgo, project] : [weekAgo];

  // Sessions this week
  const sessions = db.prepare(`
    SELECT project, COUNT(*) as count,
      SUM(prompt_counter) as total_prompts,
      MIN(created_at) as first, MAX(last_activity_at) as last
    FROM mem_sessions
    WHERE created_at >= ? ${pFilter}
    GROUP BY project ORDER BY count DESC
  `).all(...pParams) as { project: string; count: number; total_prompts: number; first: string; last: string }[];

  // Observations this week by type
  const typeBreakdown = db.prepare(`
    SELECT type, COUNT(*) as count FROM mem_observations
    WHERE created_at >= ? ${pFilter}
    GROUP BY type ORDER BY count DESC
  `).all(...pParams) as { type: string; count: number }[];

  // Observations by day
  const dailyActivity = db.prepare(`
    SELECT date(created_at) as day, COUNT(*) as count
    FROM mem_observations
    WHERE created_at >= ? ${pFilter}
    GROUP BY date(created_at) ORDER BY day
  `).all(...pParams) as { day: string; count: number }[];

  // Total observations this week
  const totalObs = (db.prepare(
    `SELECT COUNT(*) as c FROM mem_observations WHERE created_at >= ? ${pFilter}`
  ).get(...pParams) as { c: number }).c;

  // Total summaries this week
  const totalSums = (db.prepare(
    `SELECT COUNT(*) as c FROM mem_summaries WHERE created_at >= ? ${pFilter}`
  ).get(...pParams) as { c: number }).c;

  // Files modified (from observations)
  const filesModified = db.prepare(`
    SELECT files_modified FROM mem_observations
    WHERE created_at >= ? ${pFilter} AND files_modified != '[]'
  `).all(...pParams) as { files_modified: string }[];

  const uniqueFiles = new Set<string>();
  filesModified.forEach((r) => {
    try {
      const files = JSON.parse(r.files_modified) as string[];
      files.forEach((f) => uniqueFiles.add(f));
    } catch {}
  });

  // Tasks completed this week
  const taskFilter = project ? "AND project_slug = ?" : "";
  const taskParams = project ? [weekAgo, project] : [weekAgo];
  const tasksCompleted = (db.prepare(
    `SELECT COUNT(*) as c FROM tasks WHERE completed_at >= ? ${taskFilter} AND status = 'done'`
  ).get(...taskParams) as { c: number }).c;

  // Shipping streak (consecutive days with observations)
  let streak = 0;
  for (let i = 0; i < 30; i++) {
    const day = format(subDays(new Date(), i), "yyyy-MM-dd");
    const streakParams = project ? [day, project] : [day];
    const hasActivity = (db.prepare(
      `SELECT COUNT(*) as c FROM mem_observations WHERE date(created_at) = ? ${project ? "AND project = ?" : ""}`
    ).get(...streakParams) as { c: number }).c;
    if (hasActivity > 0) streak++;
    else break;
  }

  const conceptBreakdown = getWeeklyConceptBreakdown(weekAgo, project);
  const instinctStats = getWeeklyInstinctStats(weekAgo, project);

  return {
    sessions,
    typeBreakdown,
    dailyActivity,
    totalObs,
    totalSums,
    uniqueFiles: uniqueFiles.size,
    tasksCompleted,
    streak,
    conceptBreakdown,
    instinctStats,
  };
}

const typeColors: Record<string, string> = {
  decision: "text-warning",
  bugfix: "text-danger",
  feature: "text-success",
  refactor: "text-info",
  discovery: "text-info",
  change: "text-primary",
  investigation: "text-warning",
};

export default async function RetroPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const params = await searchParams;
  const project = params.project || undefined;
  const projects = getProjects();
  const data = await getWeeklyData(project);
  const taskStats = await fetchTaskStats();
  const maxDaily = Math.max(...data.dailyActivity.map((d) => d.count), 1);

  return (
    <LiveWrapper project={project}>
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display">Weekly Retro</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {project
            ? `Metrics for ${project} from the past 7 days.`
            : "Metrics and trends from the past 7 days."}
        </p>
      </div>

      {/* Project Filter */}
      <ProjectFilter projects={projects} current={project} basePath="/retro" />

      {/* Summary Stats */}
      <Parallax speed={0.2}>
        <StaggerContainer className="flex flex-wrap items-baseline gap-x-10 gap-y-4 pb-8 border-b border-border">
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{data.sessions.reduce((a, s) => a + s.count, 0)}</span>
            <span className="text-sm text-muted-foreground">sessions</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{data.totalObs}</span>
            <span className="text-sm text-muted-foreground">observations</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-success">{data.tasksCompleted}</span>
            <span className="text-sm text-muted-foreground">tasks done</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-primary">{data.streak}</span>
            <span className="text-sm text-muted-foreground">day streak</span>
          </StaggerItem>
        </StaggerContainer>
      </Parallax>

      {/* Streak warmth */}
      {data.streak > 0 && (
        <p className="text-sm text-muted-foreground -mt-2 italic">
          {data.streak <= 3
            ? "Building momentum."
            : data.streak <= 6
              ? "On a roll. Keep it going."
              : "A full week. Remarkable consistency."}
        </p>
      )}

      {/* Daily Activity Bar Chart */}
      <ScrollSpringUp>
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              Daily Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.dailyActivity.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-4">
                A fresh week awaits.
              </p>
            ) : (
              <DailyBarChart
                data={data.dailyActivity.map((d) => ({
                  label: format(new Date(d.day), "EEE"),
                  count: d.count,
                }))}
              />
            )}
          </CardContent>
        </Card>
      </ScrollSpringUp>

      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity Breakdown */}
        <StaggerItem>
        <Card className="glass-card hover-lift">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              Activity Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.typeBreakdown.length === 0 ? (
              <p className="text-muted-foreground text-sm">Observations will appear as you work.</p>
            ) : (
              <div className="space-y-2">
                {data.typeBreakdown.map((t) => {
                  const pct = Math.round((t.count / data.totalObs) * 100);
                  return (
                    <div key={t.type} className="flex items-center gap-3">
                      <span className={`text-xs font-medium w-24 ${typeColors[t.type] || "text-muted-foreground"}`}>
                        {t.type}
                      </span>
                      <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full bg-primary/50 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-12 text-right">{t.count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
        </StaggerItem>

        {/* By Project */}
        <StaggerItem>
        <Card className="glass-card hover-lift">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-muted-foreground" />
              By Project
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.sessions.length === 0 ? (
              <p className="text-muted-foreground text-sm">No sessions this week yet.</p>
            ) : (
              <div className="space-y-3">
                {data.sessions.map((s) => (
                  <div key={s.project} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">{s.project}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.count} sessions, {s.total_prompts} prompts
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground/60">
                      {formatDistanceToNow(new Date(s.last + "Z"), { addSuffix: true })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        </StaggerItem>
      </StaggerContainer>

      {/* Additional Stats */}
      {(data.uniqueFiles > 0 || data.totalSums > 0 || taskStats.pending > 0) && (
        <ScrollReveal>
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3 pt-8 border-t border-border">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl tabular-nums">{data.uniqueFiles}</span>
              <span className="text-sm text-muted-foreground">files modified</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl tabular-nums">{data.totalSums}</span>
              <span className="text-sm text-muted-foreground">summaries</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl tabular-nums">{taskStats.pending}</span>
              <span className="text-sm text-muted-foreground">pending tasks</span>
            </div>
          </div>
        </ScrollReveal>
      )}
      {/* Concept Breakdown + Instinct Stats */}
      <StaggerContainer className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {data.conceptBreakdown.length > 0 && (
          <StaggerItem>
            <Card className="glass-card hover-lift">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Tag className="h-4 w-4 text-muted-foreground" />
                  Concept Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {data.conceptBreakdown.slice(0, 7).map((c) => {
                    const pct = Math.round((c.count / data.totalObs) * 100);
                    return (
                      <div key={c.concept} className="flex items-center gap-3">
                        <span className="text-xs font-medium w-32 text-muted-foreground truncate">
                          {c.concept}
                        </span>
                        <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                          <div className="h-full bg-info/50 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-muted-foreground w-8 text-right">{c.count}</span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </StaggerItem>
        )}

        {data.instinctStats.totalInstincts > 0 && (
          <StaggerItem>
            <Card className="glass-card hover-lift">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-warning" />
                  Instincts
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-8">
                  <div>
                    <span className="font-display text-2xl tabular-nums">{data.instinctStats.totalInstincts}</span>
                    <span className="text-xs text-muted-foreground ml-1">total</span>
                  </div>
                  <div>
                    <span className="font-display text-2xl tabular-nums text-primary">{data.instinctStats.highConf}</span>
                    <span className="text-xs text-muted-foreground ml-1">high confidence</span>
                  </div>
                  <div>
                    <span className="font-display text-2xl tabular-nums text-success">+{data.instinctStats.newInstincts}</span>
                    <span className="text-xs text-muted-foreground ml-1">this week</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </StaggerItem>
        )}
      </StaggerContainer>

      {/* Type Distribution Pie Chart — only show when 2+ types for meaningful comparison */}
      {data.typeBreakdown.length > 1 && (
        <ScrollSpringUp>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-sm">Type Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <TypePieChart data={data.typeBreakdown} />
            </CardContent>
          </Card>
        </ScrollSpringUp>
      )}
    </div>
    </LiveWrapper>
  );
}
