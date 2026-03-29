"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Play,
  CheckCircle,
  Lock,
  Unlock,
  AlertTriangle,
  User,
  FileText,
} from "lucide-react";

const statusColors: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  claimed: "bg-info/10 text-info",
  in_progress: "bg-primary/10 text-primary",
  done: "bg-success/10 text-success",
  blocked: "bg-danger/10 text-danger",
};

const statusIcons: Record<string, typeof Play> = {
  pending: FileText,
  claimed: User,
  in_progress: Play,
  done: CheckCircle,
  blocked: AlertTriangle,
};

type SprintStory = {
  id: number;
  sprint_id: number;
  task_id: number;
  assigned_session: string | null;
  status: string;
  locked_files: string;
  started_at: string | null;
  completed_at: string | null;
  title: string;
  description: string;
  priority: string;
  acceptance_criteria: string;
};

type Sprint = {
  id: number;
  name: string;
  project: string;
  status: string;
  created_at: string;
  completed_at: string | null;
};

export function SprintBoard({
  sprint,
  stories,
  onStart,
  onComplete,
}: {
  sprint: Sprint;
  stories: SprintStory[];
  onStart: () => Promise<void>;
  onComplete: () => Promise<void>;
}) {
  const [acting, setActing] = useState(false);

  const done = stories.filter((s) => s.status === "done").length;
  const pct = stories.length > 0 ? Math.round((done / stories.length) * 100) : 0;

  const allLocked = new Map<string, string>();
  for (const s of stories) {
    if (s.status === "claimed" || s.status === "in_progress") {
      try {
        for (const f of JSON.parse(s.locked_files)) {
          allLocked.set(f, s.assigned_session?.slice(0, 8) || "?");
        }
      } catch {}
    }
  }

  return (
    <div className="space-y-4">
      {/* Sprint Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">{sprint.name}</h2>
          <p className="text-xs text-muted-foreground">{sprint.project}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={sprint.status === "active" ? "default" : "secondary"}>
            {sprint.status}
          </Badge>
          {sprint.status === "planning" && (
            <Button
              size="sm"
              disabled={acting}
              onClick={async () => { setActing(true); await onStart(); setActing(false); }}
            >
              <Play className="h-3.5 w-3.5 mr-1" />
              Start Sprint
            </Button>
          )}
          {sprint.status === "active" && done === stories.length && stories.length > 0 && (
            <Button
              size="sm"
              disabled={acting}
              onClick={async () => { setActing(true); await onComplete(); setActing(false); }}
            >
              <CheckCircle className="h-3.5 w-3.5 mr-1" />
              Complete Sprint
            </Button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{done}/{stories.length} stories</span>
          <span>{pct}%</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
          <div
            className="h-full bg-success rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* File Lock Summary */}
      {allLocked.size > 0 && (
        <Card className="glass-card">
          <CardContent className="pt-3 pb-3">
            <div className="flex items-center gap-2 mb-2">
              <Lock className="h-3.5 w-3.5 text-warning" />
              <span className="text-xs font-medium">Locked Files ({allLocked.size})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(allLocked.entries()).map(([file, session]) => (
                <span
                  key={file}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-warning/10 text-warning"
                  title={`Locked by session ${session}`}
                >
                  {file.split("/").pop()} → {session}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stories */}
      <div className="space-y-2">
        {stories.map((story) => {
          const Icon = statusIcons[story.status] || FileText;
          const files: string[] = (() => { try { return JSON.parse(story.locked_files); } catch { return []; } })();

          return (
            <Card key={story.id} className="glass-card hover:bg-muted/50 transition-colors">
              <CardContent className="pt-3 pb-3">
                <div className="flex items-start gap-3">
                  <div className={`rounded-md p-1.5 mt-0.5 ${statusColors[story.status]}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium">{story.title}</span>
                      <Badge variant="secondary" className="text-[10px]">{story.priority}</Badge>
                      <Badge variant="outline" className="text-[10px]">#{story.id}</Badge>
                    </div>
                    {story.assigned_session && (
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <User className="h-2.5 w-2.5" />
                        {story.assigned_session.slice(0, 12)}...
                      </p>
                    )}
                    {files.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {files.map((f) => (
                          <span key={f} className="text-[10px] px-1.5 py-0 rounded-full bg-muted text-muted-foreground flex items-center gap-0.5">
                            <Lock className="h-2 w-2" />
                            {f.split("/").pop()}
                          </span>
                        ))}
                      </div>
                    )}
                    {story.acceptance_criteria && (
                      <p className="text-[10px] text-muted-foreground/60 mt-1 line-clamp-1">
                        {story.acceptance_criteria.replace(/- \[ \]/g, "").slice(0, 100)}
                      </p>
                    )}
                  </div>
                  <Badge className={`text-[10px] shrink-0 ${statusColors[story.status]}`}>
                    {story.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
