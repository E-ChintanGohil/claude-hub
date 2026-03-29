"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchableSelect } from "@/components/searchable-select";
import { DateRangePicker } from "@/components/date-range-picker";
import { FileText, Filter } from "lucide-react";
import { MarkdownContent } from "@/components/markdown-content";
import type { ProjectInfo } from "@/lib/scanner";
import { format } from "date-fns";

type LogEntry = {
  project?: string;
  date: string;
  content: string;
};

export function LogsViewer({
  logs,
  projects,
}: {
  logs: LogEntry[];
  projects: ProjectInfo[];
}) {
  const [projectFilter, setProjectFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState(format(new Date(), "yyyy-MM-dd"));
  const [dateTo, setDateTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [dateLabel, setDateLabel] = useState("Today");

  const projectsWithLogs = useMemo(() => {
    const slugs = new Set(logs.map((l) => l.project).filter(Boolean));
    return projects.filter((p) => slugs.has(p.slug));
  }, [logs, projects]);

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      if (projectFilter !== "all" && log.project !== projectFilter) return false;
      if (dateFrom && log.date < dateFrom) return false;
      if (dateTo && log.date > dateTo) return false;
      return true;
    });
  }, [logs, projectFilter, dateFrom, dateTo]);

  const groupedByDate = useMemo(() => {
    const grouped: Record<string, LogEntry[]> = {};
    for (const log of filtered) {
      if (!grouped[log.date]) grouped[log.date] = [];
      grouped[log.date].push(log);
    }
    return grouped;
  }, [filtered]);

  const dates = Object.keys(groupedByDate).sort().reverse();

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Filter className="h-4 w-4 text-muted-foreground" />

        <SearchableSelect
          className="w-[200px]"
          value={projectFilter}
          onChange={setProjectFilter}
          placeholder="All Projects"
          options={[
            { value: "all", label: "All Projects" },
            ...projectsWithLogs.map((p) => ({ value: p.slug, label: p.name })),
          ]}
        />

        <DateRangePicker
          value={{ from: dateFrom, to: dateTo, label: dateLabel }}
          onChange={(val) => {
            setDateFrom(val.from);
            setDateTo(val.to);
            setDateLabel(val.label || `${val.from} — ${val.to}`);
          }}
        />

        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} log{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Log entries */}
      {dates.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
              <FileText className="h-10 w-10" />
              <p className="text-sm">Nothing logged in this range.</p>
              <p className="text-xs">
                Try a wider date range or different project.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        dates.map((date) => (
          <div key={date} className="space-y-3">
            <h2 className="text-lg font-semibold sticky top-0 bg-background py-2 z-10">
              {date}
            </h2>
            {groupedByDate[date].map((log, idx) => (
              <Card key={`${date}-${log.project}-${idx}`} className="glass-card hover-lift">
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="text-primary border-primary/30"
                    >
                      {log.project}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <MarkdownContent content={log.content} />
                </CardContent>
              </Card>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
