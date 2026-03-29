"use client";

import { useState, useEffect } from "react";
import {
  Info, Loader2, X, Sparkles,
  Activity, Award, ArrowUpRight,
  Brain, Flame, Shield,
  Compass, Hammer, Layers,
  Workflow, Zap, Lightbulb,
  PiggyBank, CheckCircle, AlertTriangle,
  Clock, Target, Scale,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { MarkdownContent } from "@/components/markdown-content";

const SECTION_TITLES: Record<string, string> = {
  stats: "Daily Health Check",
  focus: "Deep Work Quality",
  readWrite: "Explore vs Execute",
  toolUsage: "How You Work",
  costByProject: "Investment & ROI",
  timeByProject: "Where Your Hours Go",
};

// Section-specific heading icons and colors
const HEADING_STYLES: Record<string, { icon: LucideIcon; color: string }> = {
  // Stats
  "Today's Pulse": { icon: Activity, color: "text-info" },
  "Wins Today": { icon: Award, color: "text-success" },
  "Tomorrow's Edge": { icon: ArrowUpRight, color: "text-primary" },
  // Focus
  "Focus Profile": { icon: Brain, color: "text-info" },
  "Flow States": { icon: Flame, color: "text-success" },
  "Switch Less": { icon: Shield, color: "text-warning" },
  // Read/Write
  "Work Mode": { icon: Compass, color: "text-info" },
  "Building Well": { icon: Hammer, color: "text-success" },
  "Phase Check": { icon: Layers, color: "text-chart-5" },
  // Tool Usage
  "Workflow Shape": { icon: Workflow, color: "text-info" },
  "Power Moves": { icon: Zap, color: "text-success" },
  "Try This": { icon: Lightbulb, color: "text-primary" },
  // Cost
  "Spend Map": { icon: PiggyBank, color: "text-info" },
  "Good Value": { icon: CheckCircle, color: "text-success" },
  "Cost Watch": { icon: AlertTriangle, color: "text-warning" },
  // Time
  "Time Split": { icon: Clock, color: "text-info" },
  "Deep Invest": { icon: Target, color: "text-success" },
  "Rebalance": { icon: Scale, color: "text-danger" },
};

function parseInsightSections(content: string) {
  const sections: { title: string; body: string }[] = [];
  const parts = content.split(/^###\s+/m).filter(Boolean);

  for (const part of parts) {
    const newline = part.indexOf("\n");
    if (newline === -1) continue;
    const title = part.slice(0, newline).trim();
    const body = part.slice(newline + 1).trim();
    if (body) sections.push({ title, body });
  }

  return sections;
}

export function InsightButton({
  section,
  data,
}: {
  section: string;
  data: Record<string, unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [insight, setInsight] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const fetchInsight = async () => {
    if (insight) {
      setOpen(true);
      return;
    }
    setOpen(true);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "insight", section, data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate insight");
      setInsight(json.insight);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const sections = insight ? parseInsightSections(insight) : [];

  return (
    <>
      <button
        onClick={fetchInsight}
        className="p-1 rounded-md hover:bg-muted/80 transition-colors text-muted-foreground hover:text-foreground"
        title="AI Insight"
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-in fade-in-0"
            onClick={() => setOpen(false)}
          />

          <div className="relative w-full max-w-lg mx-4 bg-popover border border-border rounded-2xl shadow-2xl shadow-black/20 animate-in fade-in-0 zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {SECTION_TITLES[section] || "AI Insight"}
                </span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-5 max-h-[70vh] overflow-y-auto">
              {loading && (
                <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <span className="text-sm">Analyzing your data...</span>
                </div>
              )}
              {error && (
                <p className="text-sm text-danger py-4">{error}</p>
              )}
              {insight && !loading && sections.length > 0 && (
                <div className="space-y-5">
                  {sections.map((s) => {
                    const meta = HEADING_STYLES[s.title];
                    const Icon = meta?.icon || Activity;
                    const color = meta?.color || "text-muted-foreground";
                    return (
                      <div key={s.title}>
                        <div className="flex items-center gap-2 mb-2">
                          <Icon className={`h-4 w-4 ${color}`} />
                          <span className={`text-xs font-semibold uppercase tracking-wider ${color}`}>
                            {s.title}
                          </span>
                        </div>
                        <div className="text-sm leading-relaxed text-muted-foreground pl-6">
                          <MarkdownContent content={s.body} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {/* Fallback if parsing fails */}
              {insight && !loading && sections.length === 0 && (
                <div className="text-sm leading-relaxed">
                  <MarkdownContent content={insight} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
