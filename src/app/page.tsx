export const dynamic = "force-dynamic";

import { fetchTaskStats } from "@/lib/actions";
import { getDb } from "@/lib/db";
import { subDays, format } from "date-fns";
import { LiveWrapper } from "@/components/live-wrapper";
import { DashboardClient } from "@/components/dashboard-client";

const MAX_GAP = 300; // 5 min

// Cost per tool call type (estimated Opus API equivalent)
const COST_MAP: Record<string, number> = {
  Read: 0.02, Glob: 0.02, Grep: 0.02, ToolSearch: 0.01,
  Edit: 0.04, Bash: 0.04,
  Write: 0.08, Agent: 0.08,
  WebSearch: 0.03, WebFetch: 0.03,
};
const DEFAULT_COST = 0.03;
const COMPRESSION_COST = 0.005; // Sonnet per compressed observation
const SUMMARY_COST = 0.01; // Sonnet per AI transcript summary

type RangeData = {
  totalMinutes: number;
  totalObs: number;
  sessions: number;
  cost: { total: number; mainCalls: number; compression: number; summaries: number };
  costByProject: { project: string; cost: number; calls: number }[];
  timeByProject: { project: string; minutes: number }[];
  readWrite: { project: string; reads: number; writes: number; investigations: number; total: number }[];
  toolUsage: { category: string; count: number }[];
  focusScore: number;
  focusSwitches: number;
  focusTimeline: { project: string; count: number }[];
  longestFocus: { project: string; count: number };
  peakHours: { hour: number; count: number }[];
};

function computeRange(from: string, to: string): RangeData {
  const db = getDb();

  // Active time per project (gap-based)
  const timeRows = db.prepare(`
    SELECT project, SUM(active_seconds) / 60.0 as mins
    FROM (
      SELECT project,
        CASE WHEN prev IS NULL THEN 30 WHEN gap <= ${MAX_GAP} THEN gap ELSE 30 END as active_seconds
      FROM (
        SELECT project,
          LAG(created_at) OVER (PARTITION BY session_id ORDER BY created_at) as prev,
          (julianday(created_at) - julianday(LAG(created_at) OVER (PARTITION BY session_id ORDER BY created_at))) * 86400 as gap
        FROM mem_observations WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ?
      )
    ) GROUP BY project HAVING mins > 0 ORDER BY mins DESC
  `).all(from, to) as { project: string; mins: number }[];

  const totalMinutes = Math.round(timeRows.reduce((s, r) => s + r.mins, 0));

  // Observations by tool for cost
  const toolRows = db.prepare(`
    SELECT tool_name, project, COUNT(*) as cnt
    FROM mem_observations WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ?
    GROUP BY tool_name, project
  `).all(from, to) as { tool_name: string; project: string; cnt: number }[];

  let mainCallsCost = 0;
  const projectCosts: Record<string, { cost: number; calls: number }> = {};
  let totalObs = 0;

  for (const r of toolRows) {
    const unitCost = COST_MAP[r.tool_name] ?? DEFAULT_COST;
    const cost = r.cnt * unitCost;
    mainCallsCost += cost;
    totalObs += r.cnt;
    if (!projectCosts[r.project]) projectCosts[r.project] = { cost: 0, calls: 0 };
    projectCosts[r.project].cost += cost;
    projectCosts[r.project].calls += r.cnt;
  }

  // Compression cost (observations with narrative = compressed)
  const compressed = (db.prepare(`
    SELECT COUNT(*) as c FROM mem_observations
    WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ? AND narrative IS NOT NULL AND narrative <> ''
  `).get(from, to) as { c: number }).c;
  const compressionCost = compressed * COMPRESSION_COST;

  // AI summary cost
  const aiSummaries = (db.prepare(`
    SELECT COUNT(*) as c FROM mem_summaries
    WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ? AND summary_source = 'ai_transcript'
  `).get(from, to) as { c: number }).c;
  const summaryCost = aiSummaries * SUMMARY_COST;

  // Add compression cost distributed by project proportion
  for (const p of Object.keys(projectCosts)) {
    const pct = projectCosts[p].calls / (totalObs || 1);
    projectCosts[p].cost += compressionCost * pct + summaryCost * pct;
  }

  const costByProject = Object.entries(projectCosts)
    .map(([project, { cost, calls }]) => ({ project, cost, calls }))
    .sort((a, b) => b.cost - a.cost);

  // Sessions
  const sessions = (db.prepare(`
    SELECT COUNT(*) as c FROM mem_sessions WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ?
  `).get(from, to) as { c: number }).c;

  // Read/Write ratio
  const readWrite = db.prepare(`
    SELECT project,
      SUM(CASE WHEN type = 'discovery' THEN 1 ELSE 0 END) as reads,
      SUM(CASE WHEN type = 'change' THEN 1 ELSE 0 END) as writes,
      SUM(CASE WHEN type = 'investigation' THEN 1 ELSE 0 END) as investigations,
      COUNT(*) as total
    FROM mem_observations WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ?
    GROUP BY project HAVING total >= 5 ORDER BY total DESC LIMIT 8
  `).all(from, to) as { project: string; reads: number; writes: number; investigations: number; total: number }[];

  // Tool usage categories
  const toolUsage = db.prepare(`
    SELECT
      CASE
        WHEN tool_name IN ('Read', 'Glob', 'Grep') THEN 'Reading'
        WHEN tool_name IN ('Edit', 'Write') THEN 'Writing'
        WHEN tool_name = 'Bash' THEN 'Running'
        WHEN tool_name = 'Agent' THEN 'Delegating'
        WHEN tool_name LIKE 'mcp__playwright%' THEN 'Testing'
        WHEN tool_name IN ('WebSearch', 'WebFetch') THEN 'Researching'
        ELSE 'Other'
      END as category,
      COUNT(*) as count
    FROM mem_observations WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ?
    GROUP BY category ORDER BY count DESC
  `).all(from, to) as { category: string; count: number }[];

  // Focus score
  const obs = db.prepare(`
    SELECT project FROM mem_observations
    WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ? ORDER BY created_at ASC
  `).all(from, to) as { project: string }[];

  let switches = 0;
  let currentProject = obs[0]?.project || "";
  let streakStart = 0;
  let longestFocus = { project: "", count: 0 };
  const timeline: { project: string; count: number }[] = obs.length > 0 ? [{ project: currentProject, count: 1 }] : [];

  for (let i = 1; i < obs.length; i++) {
    if (obs[i].project !== currentProject) {
      switches++;
      const streak = i - streakStart;
      if (streak > longestFocus.count) longestFocus = { project: currentProject, count: streak };
      currentProject = obs[i].project;
      streakStart = i;
      timeline.push({ project: currentProject, count: 1 });
    } else {
      timeline[timeline.length - 1].count++;
    }
  }
  if (obs.length > 0) {
    const final = obs.length - streakStart;
    if (final > longestFocus.count) longestFocus = { project: currentProject, count: final };
  }

  // Peak hours (activity by hour of day)
  const peakHours = db.prepare(`
    SELECT CAST(substr(time(created_at, 'localtime'), 1, 2) AS INTEGER) as hour, COUNT(*) as count
    FROM mem_observations WHERE date(created_at, 'localtime') >= ? AND date(created_at, 'localtime') <= ?
    GROUP BY hour ORDER BY hour
  `).all(from, to) as { hour: number; count: number }[];

  // Fill missing hours with 0
  const hourMap = new Map(peakHours.map((h) => [h.hour, h.count]));
  const fullPeakHours = Array.from({ length: 24 }, (_, i) => ({ hour: i, count: hourMap.get(i) || 0 }));

  return {
    totalMinutes,
    totalObs,
    sessions,
    cost: { total: mainCallsCost + compressionCost + summaryCost, mainCalls: mainCallsCost, compression: compressionCost, summaries: summaryCost },
    costByProject,
    timeByProject: timeRows.map((r) => ({ project: r.project, minutes: Math.max(1, r.mins) })),
    readWrite,
    toolUsage,
    // Exponential decay: accounts for switch rate relative to total observations
    // Coefficient 3 = forgiving (good for tracking improvement trends)
    // 21 switches in 241 obs = ~75, 50 in 1378 = ~90, 80 in 506 = ~38
    focusScore: obs.length < 2 ? 100 : Math.round(100 * Math.exp(-3 * (switches / (obs.length - 1)))),
    focusSwitches: switches,
    focusTimeline: timeline,
    longestFocus,
    peakHours: fullPeakHours,
  };
}




export default async function DashboardPage() {
  const stats = await fetchTaskStats();

  // Pre-compute all date ranges
  const ranges = {
    today: (() => { const d = format(new Date(), "yyyy-MM-dd"); return { from: d, to: d }; })(),
    yesterday: (() => { const d = format(subDays(new Date(), 1), "yyyy-MM-dd"); return { from: d, to: d }; })(),
    "3days": { from: format(subDays(new Date(), 2), "yyyy-MM-dd"), to: format(new Date(), "yyyy-MM-dd") },
    "7days": { from: format(subDays(new Date(), 6), "yyyy-MM-dd"), to: format(new Date(), "yyyy-MM-dd") },
    "30days": { from: format(subDays(new Date(), 29), "yyyy-MM-dd"), to: format(new Date(), "yyyy-MM-dd") },
  };

  const rangeData: Record<string, RangeData> = {};
  for (const [key, { from, to }] of Object.entries(ranges)) {
    rangeData[key] = computeRange(from, to);
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <LiveWrapper>
    <div className="w-full space-y-5">
      <p className="font-display text-lg text-muted-foreground">{greeting}</p>

      {/* Client component handles date-filtered sections */}
      <DashboardClient
        data={rangeData}
        pendingTasks={stats.pending}
        inProgressTasks={stats.in_progress}
        doneTasks={stats.done}
        byProject={stats.byProject}
        customRangeFetcher={async (from: string, to: string) => {
          "use server";
          return computeRange(from, to);
        }}
      />
    </div>
    </LiveWrapper>
  );
}
