import { fetchSprints, fetchSprint, startSprint, completeSprint, fetchSprintStats } from "@/lib/sprint-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Zap, CheckCircle, Lock, Layers } from "lucide-react";
import { SprintBoard } from "@/components/sprint-board";
import { FadeIn, StaggerContainer, StaggerItem, Parallax } from "@/components/motion";
import Link from "next/link";

export default async function SprintsPage({
  searchParams,
}: {
  searchParams: Promise<{ sprint?: string }>;
}) {
  const params = await searchParams;
  const sprintId = params.sprint ? parseInt(params.sprint) : undefined;

  const [sprints, stats] = await Promise.all([
    fetchSprints(),
    fetchSprintStats(),
  ]);

  // If a specific sprint is selected, show its board
  const activeSprint = sprintId ? await fetchSprint(sprintId) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display">Sprints</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Parallel sessions working on stories simultaneously with file-level conflict prevention.
        </p>
      </div>

      {/* Stats */}
      <Parallax speed={0.15}>
        <StaggerContainer className="flex flex-wrap items-baseline gap-x-10 gap-y-4 pb-8 border-b border-border">
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums">{stats.total}</span>
            <span className="text-sm text-muted-foreground">sprints</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-primary">{stats.active}</span>
            <span className="text-sm text-muted-foreground">active</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-info">{stats.activeStories}</span>
            <span className="text-sm text-muted-foreground">stories in progress</span>
          </StaggerItem>
          <StaggerItem className="flex items-baseline gap-2">
            <span className="font-display text-4xl tabular-nums text-warning">{stats.lockedFileCount}</span>
            <span className="text-sm text-muted-foreground">files locked</span>
          </StaggerItem>
        </StaggerContainer>
      </Parallax>

      {/* Active Sprint Board */}
      {activeSprint && (
        <FadeIn>
          <SprintBoard
            sprint={activeSprint.sprint}
            stories={activeSprint.stories}
            onStart={async () => {
              "use server";
              await startSprint(activeSprint.sprint.id);
            }}
            onComplete={async () => {
              "use server";
              await completeSprint(activeSprint.sprint.id);
            }}
          />
        </FadeIn>
      )}

      {/* Sprint List */}
      {!activeSprint && (
        <div className="space-y-3">
          {sprints.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-6 text-center text-muted-foreground text-sm">
                No sprints yet. Use <code className="text-primary">/sprint</code> to create one from stories.
              </CardContent>
            </Card>
          ) : (
            sprints.map((s) => {
              const pct = s.total_stories > 0 ? Math.round((s.done_stories / s.total_stories) * 100) : 0;
              return (
                <Link key={s.id} href={`/sprints?sprint=${s.id}`}>
                  <Card className="glass-card hover:bg-muted/50 transition-colors hover-lift cursor-pointer">
                    <CardContent className="pt-3 pb-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Layers className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium">{s.name}</span>
                          <span className="text-xs text-muted-foreground">{s.project}</span>
                        </div>
                        <Badge variant={s.status === "active" ? "default" : s.status === "completed" ? "secondary" : "outline"}>
                          {s.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex-1 bg-muted rounded-full h-1.5 overflow-hidden">
                          <div className="h-full bg-success rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {s.done_stories}/{s.total_stories} done
                        </span>
                        {s.active_stories > 0 && (
                          <span className="text-xs text-info shrink-0">
                            {s.active_stories} active
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })
          )}
        </div>
      )}

      {/* How it works */}
      <Card className="glass-card">
        <CardContent className="pt-4 pb-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            How Parallel Sprints Work
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <Layers className="h-3.5 w-3.5 text-info shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Create</p>
                <p>Use <code>/sprint</code> or <code>/story</code> to break a feature into stories, then group them into a sprint.</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Lock className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Claim &amp; Lock</p>
                <p>Each Claude session claims a story and locks its files. Other sessions see conflicts before they start.</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground">Complete</p>
                <p>When done, files unlock automatically. Sprint completes when all stories are done.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
