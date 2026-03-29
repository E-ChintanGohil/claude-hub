import {
  fetchInstincts,
  fetchInstinctStats,
  createInstinct,
  reinforceInstinct,
  weakenInstinct,
  updateInstinct,
  deleteInstinct,
} from "@/lib/memory-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, Zap, Shield } from "lucide-react";
import { InstinctManager } from "@/components/instinct-manager";
import { FadeIn, StaggerContainer, StaggerItem, Parallax } from "@/components/motion";

const domainColors: Record<string, string> = {
  "code-style": "text-info",
  "testing": "text-success",
  "git": "text-primary",
  "debugging": "text-danger",
  "workflow": "text-warning",
  "architecture": "text-info",
};

export default async function InstinctsPage() {
  const [instincts, stats] = await Promise.all([
    fetchInstincts(),
    fetchInstinctStats(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display">Instincts</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Learned behavioral patterns. Confidence increases on repetition, decreases on contradiction.
        </p>
      </div>

      {/* Stats */}
      <Parallax speed={0.15}>
        <StaggerContainer className="flex flex-wrap items-baseline gap-x-10 gap-y-4 pb-8 border-b border-border">
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{stats.total}</span>
            <span className="text-sm text-muted-foreground">total</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-success">{stats.enabled}</span>
            <span className="text-sm text-muted-foreground">active</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-primary">{stats.highConfidence}</span>
            <span className="text-sm text-muted-foreground">high confidence</span>
          </StaggerItem>
        </StaggerContainer>
      </Parallax>

      {/* Domain Breakdown */}
      {stats.byDomain.length > 0 && (
        <FadeIn>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">Domains</span>
            {stats.byDomain.map((d) => (
              <Badge key={d.domain} variant="secondary" className="gap-1.5">
                <span className={domainColors[d.domain] || "text-muted-foreground"}>
                  {d.domain}
                </span>
                <span className="text-muted-foreground">{d.count}</span>
                <span className="text-muted-foreground/50 text-[10px]">
                  avg {(d.avg_confidence * 100).toFixed(0)}%
                </span>
              </Badge>
            ))}
          </div>
        </FadeIn>
      )}

      {/* Instinct Manager */}
      <InstinctManager
        instincts={instincts}
        onReinforce={async (id) => {
          "use server";
          await reinforceInstinct(id);
        }}
        onWeaken={async (id) => {
          "use server";
          await weakenInstinct(id);
        }}
        onToggle={async (id, enabled) => {
          "use server";
          await updateInstinct(id, { enabled });
        }}
        onDelete={async (id) => {
          "use server";
          await deleteInstinct(id);
        }}
        onCreate={async (data) => {
          "use server";
          await createInstinct({
            pattern: data.pattern,
            domain: data.domain as any,
            is_global: data.is_global,
            project: data.project,
          });
        }}
      />

      {/* How it works */}
      <Card className="glass-card">
        <CardContent className="pt-4 pb-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-warning" />
            How Instincts Work
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <Zap className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Learning</p>
                <p>Patterns start at 30% confidence. Each reinforcement adds +10%, up to 90%.</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Shield className="h-3.5 w-3.5 text-info shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Domains</p>
                <p>code-style, testing, git, debugging, workflow, architecture. Scoped per-project or global.</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Lightbulb className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Application</p>
                <p>High-confidence instincts (70%+) are injected at session start to guide Claude&apos;s behavior.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
