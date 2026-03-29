"use client";

import { useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  RadialBarChart,
  RadialBar,
} from "recharts";
import { Badge } from "@/components/ui/badge";

// Theme-aware colors via CSS custom properties
const T = {
  chart1: "var(--chart-1)",
  chart2: "var(--chart-2)",
  chart3: "var(--chart-3)",
  chart4: "var(--chart-4)",
  chart5: "var(--chart-5)",
  success: "var(--success)",
  info: "var(--info)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  primary: "var(--primary)",
  muted: "var(--muted-foreground)",
  border: "var(--border)",
  bg: "var(--background)",
};

const COLORS: Record<string, string> = {
  discovery: T.info,
  change: T.chart5,
  decision: T.warning,
  bugfix: T.danger,
  feature: T.success,
  refactor: T.chart3,
  investigation: T.chart4,
};

const TYPE_LABELS: Record<string, string> = {
  discovery: "Discovery (reads, searches)",
  change: "Change (writes, edits)",
  decision: "Decision",
  bugfix: "Bug Fix",
  feature: "Feature",
  refactor: "Refactor",
  investigation: "Investigation",
};

const AXIS_TICK = { fontSize: 10, fill: "var(--muted-foreground)" };

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name?: string; payload?: Record<string, unknown> }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
      {label && <p className="text-muted-foreground mb-1">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} className="text-foreground font-medium">
          {entry.name ? `${entry.name}: ` : ""}{entry.value}
        </p>
      ))}
    </div>
  );
}

function ChartLegend({
  payload,
}: {
  payload?: Array<{ value: string; color: string }>;
}) {
  if (!payload?.length) return null;
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-3">
      {payload.map((entry) => (
        <div key={entry.value} className="flex items-center gap-1.5">
          <div
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-[11px] text-muted-foreground">
            {TYPE_LABELS[entry.value] || entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

// --- Activity Area Chart (used on memory/retro pages) ---

export function ActivityAreaChart({
  data,
  title,
}: {
  data: { label: string; count: number }[];
  title?: string;
}) {
  if (data.length === 0) return null;

  return (
    <div>
      {title && (
        <p className="text-[11px] text-muted-foreground mb-2 text-center">{title}</p>
      )}
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="areaGradActivity" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={T.chart2} stopOpacity={0.35} />
              <stop offset="100%" stopColor={T.chart2} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={30} />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="count"
            name="Observations"
            stroke={T.chart2}
            strokeWidth={2}
            fill="url(#areaGradActivity)"
            animationDuration={600}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// --- Daily Bar Chart (used on retro page) ---

export function DailyBarChart({
  data,
}: {
  data: { label: string; count: number }[];
}) {
  if (data.length === 0) return null;
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <div>
      <p className="text-[11px] text-muted-foreground mb-2 text-center">
        {total} observations across {data.length} {data.length === 1 ? "day" : "days"}
      </p>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data}>
          <defs>
            <linearGradient id="gradDailyBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={T.chart2} stopOpacity={0.8} />
              <stop offset="100%" stopColor={T.chart2} stopOpacity={0.35} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="count" name="Observations" fill="url(#gradDailyBar)" radius={[4, 4, 0, 0]} animationDuration={600} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// --- Type Pie Chart (used on retro page) ---

export function TypePieChart({
  data,
}: {
  data: { type: string; count: number }[];
}) {
  if (data.length === 0) return null;
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <div>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="type"
            cx="50%"
            cy="45%"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={3}
            stroke={T.bg}
            strokeWidth={2}
            animationDuration={600}
            animationEasing="ease-out"
            label={false}
          >
            {data.map((entry) => (
              <Cell key={entry.type} fill={COLORS[entry.type] || T.muted} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as { type: string; count: number };
              const pct = Math.round((d.count / total) * 100);
              return (
                <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
                  <p className="text-muted-foreground">{TYPE_LABELS[d.type] || d.type}</p>
                  <p className="text-foreground font-medium">{d.count} ({pct}%)</p>
                </div>
              );
            }}
          />
          <Legend content={<ChartLegend />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// --- Read/Write Radar Chart ---

const RADAR_COLORS = [T.chart3, T.chart2, T.chart5, T.chart1, T.chart4, T.warning];

export function ReadWriteChart({
  data,
}: {
  data: { project: string; reads: number; writes: number; investigations: number; total: number }[];
}) {
  const radarData = [
    { axis: "Reading", ...Object.fromEntries(data.map((d) => [d.project, Math.round((d.reads / d.total) * 100)])) },
    { axis: "Writing", ...Object.fromEntries(data.map((d) => [d.project, Math.round((d.writes / d.total) * 100)])) },
    { axis: "Investigating", ...Object.fromEntries(data.map((d) => [d.project, Math.round((d.investigations / d.total) * 100)])) },
  ];

  const projects = data.slice(0, 5).map((d) => d.project);

  const avgWritePct = data.reduce((s, d) => s + d.writes / d.total, 0) / data.length * 100;
  const insight = avgWritePct < 25
    ? "Heavy on reading. Consider updating docs/architecture index."
    : avgWritePct > 60
      ? "Lots of writing. Fast execution mode."
      : "Balanced read/write ratio.";

  return (
    <div>
      <ResponsiveContainer width="100%" height={280}>
        <RadarChart data={radarData} cx="50%" cy="48%" outerRadius="80%">
          <PolarGrid stroke={T.border} gridType="circle" />
          <PolarAngleAxis dataKey="axis" tick={{ fontSize: 12, fill: "var(--foreground)", fontWeight: 500 }} />
          {projects.map((p, i) => (
            <Radar
              key={p}
              name={p}
              dataKey={p}
              stroke={RADAR_COLORS[i % RADAR_COLORS.length]}
              fill={RADAR_COLORS[i % RADAR_COLORS.length]}
              fillOpacity={0.1 + i * 0.05}
              strokeWidth={2.5}
              strokeOpacity={0.9}
              animationDuration={600}
              animationEasing="ease-out"
            />
          ))}
          <Tooltip content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null;
            return (
              <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
                <p className="text-muted-foreground mb-1">{label}</p>
                {payload.map((entry, i) => (
                  <p key={i} className="text-foreground">{entry.name}: {entry.value}%</p>
                ))}
              </div>
            );
          }} />
        </RadarChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-between mt-1">
        <div className="flex flex-wrap items-center gap-3">
          {projects.map((p, i) => (
            <span key={p} className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: RADAR_COLORS[i % RADAR_COLORS.length] }} />
              {p}
            </span>
          ))}
        </div>
        <span className="text-[10px] text-muted-foreground/60 italic">{insight}</span>
      </div>
    </div>
  );
}

// --- Tool Usage Radial Bar Chart ---

const TOOL_COLORS: Record<string, string> = {
  Reading: T.chart3,
  Writing: T.chart2,
  Running: T.chart5,
  Delegating: T.info,
  Testing: T.chart4,
  Researching: T.chart1,
  Other: T.muted,
};

export function ToolUsageChart({
  data,
}: {
  data: { category: string; count: number }[];
}) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const top = data[0];
  const topPct = Math.round((top.count / total) * 100);
  const maxCount = Math.max(...data.map((d) => d.count));

  const radialData = data.map((d) => ({
    name: d.category,
    value: Math.round((d.count / maxCount) * 100),
    count: d.count,
    fill: TOOL_COLORS[d.category] || T.muted,
  })).reverse(); // reverse so largest is outermost

  const insight =
    top.category === "Reading" && topPct > 55
      ? `${topPct}% reading. Claude is exploring more than building.`
      : top.category === "Writing" && topPct > 50
        ? `${topPct}% writing. High execution rate.`
        : top.category === "Running" && topPct > 40
          ? `${topPct}% running commands. Lots of builds/deploys.`
          : `${topPct}% ${top.category.toLowerCase()}. ${total} total calls.`;

  return (
    <div>
      <ResponsiveContainer width="100%" height={240}>
        <RadialBarChart
          data={radialData}
          cx="50%"
          cy="50%"
          innerRadius="18%"
          outerRadius="90%"
          startAngle={180}
          endAngle={-180}
          barSize={14}
        >
          <RadialBar
            dataKey="value"
            cornerRadius={7}
            animationDuration={600}
            animationEasing="ease-out"
            background={{ fill: "var(--border)", opacity: 0.5 }}
          />
          <Tooltip content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload as { name: string; count: number };
            return (
              <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
                <p className="text-muted-foreground">{d.name}</p>
                <p className="text-foreground font-medium">{d.count} calls ({Math.round((d.count / total) * 100)}%)</p>
              </div>
            );
          }} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 -mt-2">
        {data.map((d) => (
          <span key={d.category} className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TOOL_COLORS[d.category] || T.muted }} />
            {d.category} ({d.count})
          </span>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground/60 text-center mt-2 italic">{insight}</p>
    </div>
  );
}

// --- Cost by Project (styled bars with proportional fill) ---

const COST_BAR_COLORS = [T.chart1, T.chart4, T.chart3, T.chart5, T.chart2, T.warning, T.info, T.danger];

export function CostTreemap({
  data,
}: {
  data: { project: string; cost: number; calls: number }[];
}) {
  const totalCost = data.reduce((s, d) => s + d.cost, 0);
  const maxCost = data[0]?.cost || 1;

  return (
    <div className="space-y-2.5">
      {data.map((d, i) => {
        const pct = (d.cost / maxCost) * 100;
        const totalPct = totalCost > 0 ? Math.round((d.cost / totalCost) * 100) : 0;
        const color = COST_BAR_COLORS[i % COST_BAR_COLORS.length];
        return (
          <div key={d.project}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-foreground font-medium">{d.project}</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground">{d.calls} calls</span>
                <span className="text-xs font-semibold text-foreground">${d.cost.toFixed(2)}</span>
              </div>
            </div>
            <div className="relative h-2.5 bg-muted rounded-full overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  backgroundColor: color,
                  opacity: 0.6,
                }}
              />
              {totalPct > 15 && (
                <span
                  className="absolute inset-y-0 flex items-center text-[9px] font-medium"
                  style={{ left: `${Math.min(pct - 1, 95)}%`, transform: "translateX(-100%)", paddingRight: 4, color: "var(--foreground)" }}
                >
                  {totalPct}%
                </span>
              )}
            </div>
          </div>
        );
      })}
      <div className="flex justify-end pt-0.5">
        <span className="text-[10px] text-muted-foreground">Total: ${totalCost.toFixed(2)}</span>
      </div>
    </div>
  );
}

// --- Time per Project Donut ---

const TIME_DONUT_COLORS = [T.chart1, T.chart3, T.chart2, T.chart5, T.chart4, T.warning, T.info, T.danger];

function fmtMin(mins: number): string {
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function TimeDonutChart({
  data,
  totalMinutes,
}: {
  data: { project: string; minutes: number }[];
  totalMinutes: number;
}) {
  const chartData = data.map((d) => ({
    name: d.project,
    value: Math.round(d.minutes),
  }));

  return (
    <div>
      <div className="relative">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={85}
              paddingAngle={3}
              stroke={T.bg}
              strokeWidth={2}
              animationDuration={600}
              animationEasing="ease-out"
              label={false}
            >
              {chartData.map((_, i) => (
                <Cell key={i} fill={TIME_DONUT_COLORS[i % TIME_DONUT_COLORS.length]} fillOpacity={0.75} />
              ))}
            </Pie>
            <Tooltip
              wrapperStyle={{ zIndex: 50 }}
              offset={20}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as { name: string; value: number };
                const pct = totalMinutes > 0 ? Math.round((d.value / totalMinutes) * 100) : 0;
                return (
                  <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
                    <p className="text-foreground font-medium">{d.name}</p>
                    <p className="text-muted-foreground">{fmtMin(d.value)} ({pct}%)</p>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label overlay — positioned above center to avoid tooltip overlap */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ marginTop: -4 }}>
          <div className="text-center bg-popover/60 backdrop-blur-[2px] rounded-lg px-3 py-1">
            <span className="text-lg font-bold text-foreground block leading-tight">{fmtMin(totalMinutes)}</span>
            <span className="text-[10px] text-muted-foreground">total</span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 -mt-1">
        {data.map((d, i) => (
          <span key={d.project} className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TIME_DONUT_COLORS[i % TIME_DONUT_COLORS.length] }} />
            {d.project} ({fmtMin(d.minutes)})
          </span>
        ))}
      </div>
    </div>
  );
}

// --- Peak Hours Area Chart ---

export function PeakHoursChart({
  data,
}: {
  data: { hour: number; count: number }[];
}) {
  const peakHour = data.reduce((max, d) => d.count > max.count ? d : max, data[0]);
  const fmtHour = (h: number) => {
    if (h === 0) return "12am";
    if (h < 12) return `${h}am`;
    if (h === 12) return "12pm";
    return `${h - 12}pm`;
  };

  const chartData = data.map((d) => ({
    label: fmtHour(d.hour),
    count: d.count,
    hour: d.hour,
  }));

  return (
    <div>
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="gradPeakHours" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={T.chart5} stopOpacity={0.4} />
              <stop offset="100%" stopColor={T.chart5} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
          <XAxis
            dataKey="label"
            tick={AXIS_TICK}
            axisLine={false}
            tickLine={false}
            interval={2}
          />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
          <Tooltip content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload as { label: string; count: number };
            return (
              <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
                <p className="text-muted-foreground">{d.label}</p>
                <p className="text-foreground font-medium">{d.count} actions</p>
              </div>
            );
          }} />
          <Area
            type="monotone"
            dataKey="count"
            stroke={T.chart5}
            strokeWidth={2}
            fill="url(#gradPeakHours)"
            animationDuration={600}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
      <p className="text-[10px] text-muted-foreground/60 text-center mt-1 italic">
        Peak: {fmtHour(peakHour.hour)} ({peakHour.count} actions)
      </p>
    </div>
  );
}

// --- Daily Trend Sparkline ---

export function DailyTrendChart({
  data,
}: {
  data: { date: string; count: number }[];
}) {
  if (data.length === 0) return null;

  const total = data.reduce((s, d) => s + d.count, 0);
  const avg = Math.round(total / data.length);

  // Single data point — area chart renders as an invisible dot, show stat instead
  if (data.length === 1) {
    return (
      <div className="flex flex-col items-center justify-center h-[160px] gap-2">
        <span className="font-display text-4xl tabular-nums">{data[0].count}</span>
        <span className="text-xs text-muted-foreground">observations today ({data[0].date.slice(5)})</span>
        <p className="text-[10px] text-muted-foreground/60 italic mt-1">
          Trend chart appears with 2+ days of data
        </p>
      </div>
    );
  }

  const chartData = data.map((d) => ({
    label: d.date.slice(5), // MM-DD
    count: d.count,
  }));

  return (
    <div>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="gradDailyTrend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={T.chart3} stopOpacity={0.35} />
              <stop offset="100%" stopColor={T.chart3} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="count"
            name="Observations"
            stroke={T.chart3}
            strokeWidth={2}
            fill="url(#gradDailyTrend)"
            animationDuration={600}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
      <p className="text-[10px] text-muted-foreground/60 text-center mt-1 italic">
        Avg {avg} observations/day across {data.length} days
      </p>
    </div>
  );
}

// --- Project Time (kept as horizontal bars) ---

const TIME_RANGES = [
  { label: "Today", value: "today" },
  { label: "Yesterday", value: "yesterday" },
  { label: "Last 3 days", value: "3days" },
  { label: "Last 7 days", value: "7days" },
] as const;

function formatMinutes(mins: number): string {
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function ProjectTimeChart({
  data,
}: {
  data: Record<string, { project: string; minutes: number; date: string }[]>;
}) {
  const [range, setRange] = useState<string>("today");

  const chartData = useMemo(() => {
    const entries = data[range] || [];
    return entries
      .sort((a, b) => b.minutes - a.minutes)
      .map((e) => ({
        project: e.project.length > 14 ? e.project.slice(0, 12) + ".." : e.project,
        fullName: e.project,
        minutes: Math.round(e.minutes),
        display: formatMinutes(e.minutes),
      }));
  }, [data, range]);

  const totalMins = chartData.reduce((s, d) => s + d.minutes, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {TIME_RANGES.map((r) => (
            <Badge
              key={r.value}
              variant={range === r.value ? "default" : "secondary"}
              className="cursor-pointer text-[10px] px-2 py-0.5"
              onClick={() => setRange(r.value)}
            >
              {r.label}
            </Badge>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {totalMins > 0 ? `Total: ${formatMinutes(totalMins)}` : "No activity"}
        </span>
      </div>
      {chartData.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">No sessions in this range.</p>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(140, chartData.length * 36)}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 40 }}>
            <defs>
              <linearGradient id="gradTimeBar" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={T.chart5} stopOpacity={0.8} />
                <stop offset="100%" stopColor={T.chart5} stopOpacity={0.4} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={T.border} horizontal={false} />
            <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => formatMinutes(v)} />
            <YAxis type="category" dataKey="project" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={100} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as { fullName: string; display: string };
                return (
                  <div className="bg-popover/95 backdrop-blur-sm border border-border/50 rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/10">
                    <p className="text-muted-foreground">{d.fullName}</p>
                    <p className="text-foreground font-medium">{d.display}</p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="minutes"
              fill="url(#gradTimeBar)"
              radius={[0, 4, 4, 0]}
              animationDuration={600}
              animationEasing="ease-out"
              label={{ position: "right" as const, fontSize: 10, fill: "var(--muted-foreground)", formatter: (v: unknown) => formatMinutes(v as number) }}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
