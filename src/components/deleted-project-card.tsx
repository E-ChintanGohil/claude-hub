"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { purgeDeletedProject } from "@/lib/actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FolderX, Trash2, Loader } from "lucide-react";
import { toast } from "sonner";

export function DeletedProjectCard({
  slug,
  taskCount,
}: {
  slug: string;
  taskCount: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const handlePurge = () => {
    startTransition(async () => {
      try {
        await purgeDeletedProject(slug);
        setConfirming(false);
        toast.success(`Project "${slug}" purged`);
        router.refresh();
      } catch {
        toast.error("Failed to purge project");
      }
    });
  };

  return (
    <Card className="border-danger/20 bg-danger/5">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <FolderX className="h-4 w-4 text-danger shrink-0" />
            <span className="font-medium truncate text-danger">{slug}</span>
          </div>
          <Badge variant="outline" className="text-danger border-danger/30 text-xs shrink-0 ml-2">
            {taskCount} task{taskCount !== 1 ? "s" : ""}
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground mb-3">
          Project directory no longer exists. Tasks are excluded from active stats.
          Deleting will permanently remove all {taskCount} task{taskCount !== 1 ? "s" : ""} and activity history.
        </p>

        {!confirming ? (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="h-3 w-3 mr-1" />
            Delete permanently
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="destructive"
              onClick={handlePurge}
              disabled={isPending}
            >
              {isPending ? (
                <Loader className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Trash2 className="h-3 w-3 mr-1" />
              )}
              Confirm delete
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirming(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
