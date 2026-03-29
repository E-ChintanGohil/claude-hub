"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CountUp } from "@/components/count-up";
import { ReadWriteChart, ToolUsageChart, CostTreemap, PeakHoursChart, TimeDonutChart } from "@/components/charts";
import { DateRangePicker } from "@/components/date-range-picker";
import {
  Clock,
  Target,
  Wrench,
  DollarSign,
  ListTodo,
  TrendingUp,
  BookOpen,
  Sun,
} from "lucide-react";
import { InsightButton } from "@/components/insight-button";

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

const RANGE_MAP: Record<string, string> = {
  Today: "today",
  Yesterday: "yesterday",
  "Last 3 days": "3days",
  "Last 7 days": "7days",
  "Last 30 days": "30days",
  "This month": "30days",
  "Last month": "30days",
};

function fmt(m: number) {
  if (m < 60) return `${Math.round(m)}m`;
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return r > 0 ? `${h}h ${r}m` : `${h}h`;
}

const FOCUS_COLORS = ["bg-info/60", "bg-primary/60", "bg-success/60", "bg-warning/60", "bg-danger/60", "bg-violet-400/60", "bg-cyan-400/60", "bg-amber-400/60"];

export function DashboardClient({
  data,
  pendingTasks,
  inProgressTasks,
  doneTasks,
  byProject,
  customRangeFetcher,
}: {
  data: Record<string, RangeData>;
  pendingTasks: number;
  inProgressTasks: number;
  doneTasks: number;
  byProject: { project: string; pending: number; in_progress: number; done: number }[];
  customRangeFetcher?: (from: string, to: string) => Promise<RangeData>;
}) {
  const [range, setRange] = useState("today");
  const [customData, setCustomData] = useState<RangeData | null>(null);
  const [dateLabel, setDateLabel] = useState("Today");

  const d = customData || data[range] || data.today;

  const focusColor = d.focusScore >= 70 ? "text-success" : d.focusScore >= 40 ? "text-warning" : "text-danger";

  return (
    <div className="space-y-5">
      {/* Date Filter */}
      <DateRangePicker
        value={{ from: "", to: "", label: dateLabel }}
        onChange={async (val) => {
          setDateLabel(val.label || `${val.from} — ${val.to}`);
          const key = val.label ? RANGE_MAP[val.label] : undefined;
          if (key && data[key]) {
            setRange(key);
            setCustomData(null);
          } else if (customRangeFetcher) {
            const result = await customRangeFetcher(val.from, val.to);
            setCustomData(result);
          }
        }}
      />

      {/* Stats Row */}
      <div className="flex items-center justify-end mb-1">
        <InsightButton section="stats" data={{
          activeTime: fmt(d.totalMinutes),
          totalMinutes: d.totalMinutes,
          sessions: d.sessions,
          focusScore: d.focusScore,
          focusSwitches: d.focusSwitches,
          toolCalls: d.totalObs,
          estimatedCost: d.cost.total,
          pendingTasks,
          inProgressTasks,
          doneTasks,
        }} />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard icon={Clock} label="Active Time" color="text-primary">
          <span className="font-display text-2xl tabular-nums block text-foreground">{fmt(d.totalMinutes)}</span>
          <span className="text-[10px] text-muted-foreground block mt-1">{d.sessions} sessions</span>
        </StatCard>

        <StatCard icon={Target} label="Focus" color="text-info">
          <CountUp value={d.focusScore} className={`font-display text-2xl tabular-nums block ${focusColor}`} />
          <span className="text-[10px] text-muted-foreground block mt-1">{d.focusSwitches} switches</span>
        </StatCard>

        <StatCard icon={Wrench} label="Tool Calls" color="text-info">
          <CountUp value={d.totalObs} className="font-display text-2xl tabular-nums block text-foreground" />
          <span className="text-[10px] text-muted-foreground block mt-1">{d.sessions} sessions</span>
        </StatCard>

        <StatCard icon={DollarSign} label="Est. Cost" color="text-warning">
          <span className="font-display text-2xl tabular-nums block text-warning">${d.cost.total.toFixed(2)}</span>
          <span className="text-[10px] text-muted-foreground block mt-1">
            calls ${d.cost.mainCalls.toFixed(2)} + AI ${(d.cost.compression + d.cost.summaries).toFixed(2)}
          </span>
        </StatCard>

        <StatCard icon={ListTodo} label="Pending" color="text-warning">
          <CountUp value={pendingTasks} className="font-display text-2xl tabular-nums block text-warning" />
          <span className="text-[10px] text-muted-foreground block mt-1">{inProgressTasks} in progress</span>
        </StatCard>

        <StatCard icon={TrendingUp} label="Done" color="text-success">
          <CountUp value={doneTasks} className="font-display text-2xl tabular-nums block text-success" />
          <span className="text-[10px] text-muted-foreground block mt-1">completed</span>
        </StatCard>
      </div>

      {/* Focus Timeline */}
      {d.focusTimeline.length > 1 && (
        <div>
          <div className="flex items-center gap-1 h-3 rounded-full overflow-hidden">
            {d.focusTimeline.map((block, i) => {
              const total = d.focusTimeline.reduce((s, b) => s + b.count, 0);
              const pct = (block.count / total) * 100;
              const idx = [...new Set(d.focusTimeline.map((t) => t.project))].indexOf(block.project);
              return <div key={i} className={`h-full ${FOCUS_COLORS[idx % FOCUS_COLORS.length]}`} style={{ width: `${pct}%` }} title={`${block.project}: ${block.count} calls`} />;
            })}
          </div>
          <div className="flex items-center gap-3 mt-1.5">
            {[...new Set(d.focusTimeline.map((t) => t.project))].map((p, i) => (
              <span key={p} className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span className={`h-1.5 w-1.5 rounded-full ${FOCUS_COLORS[i % FOCUS_COLORS.length]}`} />
                {p}
              </span>
            ))}
            <span className="ml-auto flex items-center gap-2">
              {d.longestFocus.project && (
                <span className="text-[10px] text-muted-foreground/50">
                  Longest: {d.longestFocus.count} calls on {d.longestFocus.project}
                </span>
              )}
              <InsightButton section="focus" data={{
                focusScore: d.focusScore,
                switches: d.focusSwitches,
                longestFocus: d.longestFocus,
                timeline: d.focusTimeline,
              }} />
            </span>
          </div>
        </div>
      )}

      {/* Row 1: Radar + Radial Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="glass-card h-full">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5" />
                Read vs Write
              </CardTitle>
              {d.readWrite.length > 0 && (
                <InsightButton section="readWrite" data={{ projects: d.readWrite }} />
              )}
            </div>
          </CardHeader>
          <CardContent>
            {d.readWrite.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Not enough data.</p>
            ) : (
              <ReadWriteChart data={d.readWrite} />
            )}
          </CardContent>
        </Card>

        <Card className="glass-card h-full">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
                <Wrench className="h-3.5 w-3.5" />
                How Claude Spends Time
              </CardTitle>
              {d.toolUsage.length > 0 && (
                <InsightButton section="toolUsage" data={{ categories: d.toolUsage }} />
              )}
            </div>
          </CardHeader>
          <CardContent>
            {d.toolUsage.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">No data.</p>
            ) : (
              <ToolUsageChart data={d.toolUsage} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Cost Treemap + Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {d.costByProject.length > 0 && (
          <Card className="glass-card h-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
                  <DollarSign className="h-3.5 w-3.5" />
                  Cost by Project
                </CardTitle>
                <InsightButton section="costByProject" data={{ totalCost: d.cost.total, projects: d.costByProject }} />
              </div>
            </CardHeader>
            <CardContent>
              <CostTreemap data={d.costByProject} />
            </CardContent>
          </Card>
        )}

        {d.peakHours && d.peakHours.some((h) => h.count > 0) && (
          <Card className="glass-card h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
                <Sun className="h-3.5 w-3.5" />
                Peak Hours
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PeakHoursChart data={d.peakHours} />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Row 3: Time per Project + Tasks by Project */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="glass-card h-full">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" />
                Time per Project
              </CardTitle>
              {d.timeByProject.length > 0 && (
                <InsightButton section="timeByProject" data={{ totalMinutes: d.totalMinutes, projects: d.timeByProject }} />
              )}
            </div>
          </CardHeader>
          <CardContent>
            {d.timeByProject.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">No sessions.</p>
            ) : (
              <TimeDonutChart data={d.timeByProject} totalMinutes={d.totalMinutes} />
            )}
          </CardContent>
        </Card>

        {byProject.length > 0 && (
          <Card className="glass-card h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground flex items-center gap-2">
                <ListTodo className="h-3.5 w-3.5" />
                Tasks by Project
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {byProject.map((bp) => {
                  const total = bp.pending + bp.in_progress + bp.done;
                  const donePct = total > 0 ? (bp.done / total) * 100 : 0;
                  const r = 28; const circ = 2 * Math.PI * r;
                  const dashOffset = circ - (circ * donePct / 100);
                  return (
                    <a key={bp.project} href={`/projects/${bp.project}`} className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-muted/40 transition-colors group">
                      <div className="relative w-16 h-16">
                        <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                          <circle cx="32" cy="32" r={r} fill="none" stroke="var(--border)" strokeWidth="5" />
                          <circle cx="32" cy="32" r={r} fill="none" stroke="var(--success)" strokeWidth="5" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={dashOffset} className="transition-all duration-500" />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground">{Math.round(donePct)}%</span>
                      </div>
                      <span className="text-xs font-medium text-center group-hover:text-primary transition-colors truncate w-full">{bp.project}</span>
                      <div className="flex gap-1.5 text-[10px] text-muted-foreground">
                        {bp.pending > 0 && <span className="text-warning">{bp.pending}p</span>}
                        {bp.in_progress > 0 && <span className="text-info">{bp.in_progress}a</span>}
                        <span className="text-success">{bp.done}d</span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, color, children }: { icon: React.ComponentType<{ className?: string }>; label: string; color: string; children: React.ReactNode }) {
  return (
    <div className="glass-card rounded-xl p-4 hover-lift">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`h-3.5 w-3.5 ${color}`} />
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</span>
      </div>
      {children}
    </div>
  );
}
