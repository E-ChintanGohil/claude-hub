"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/markdown-content";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Save, Loader, Pencil, Eye } from "lucide-react";

export function EditorPanel({
  title,
  content,
  onSave,
  isMarkdown = true,
}: {
  title: string;
  content: string;
  onSave: (content: string) => Promise<void>;
  isMarkdown?: boolean;
}) {
  const [value, setValue] = useState(content);
  const [editing, setEditing] = useState(!content);
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const router = useRouter();

  const hasUnsavedChanges = editing && value !== content;

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsavedChanges]);

  const handleSave = () => {
    startTransition(async () => {
      try {
        await onSave(value);
        setSaved(true);
        setEditing(false);
        toast.success("Saved successfully");
        router.refresh();
        setTimeout(() => setSaved(false), 2000);
      } catch {
        toast.error("Failed to save");
      }
    });
  };

  const handleCancel = () => {
    setValue(content);
    setEditing(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium flex items-center gap-2">
          {title}
          {hasUnsavedChanges && (
            <span className="h-2 w-2 rounded-full bg-yellow-400" title="Unsaved changes" />
          )}
        </h3>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <Button size="sm" variant="ghost" onClick={handleCancel} disabled={isPending}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={isPending || value === content}
              >
                {isPending ? (
                  <Loader className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <Save className="h-3 w-3 mr-1" />
                )}
                {saved ? "Saved!" : "Save"}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-3 w-3 mr-1" />
              Edit
            </Button>
          )}
        </div>
      </div>

      {editing ? (
        <Textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="font-mono text-sm min-h-[400px] bg-muted border-border"
          autoFocus
        />
      ) : isMarkdown && value ? (
        <div className="rounded-lg border border-border bg-muted/50 p-5">
          <MarkdownContent content={value} />
        </div>
      ) : value ? (
        <pre className="rounded-lg border border-border bg-muted/50 p-5 text-sm text-muted-foreground whitespace-pre-wrap font-mono">
          {value}
        </pre>
      ) : (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No content. Click Edit to add.
        </div>
      )}
    </div>
  );
}
