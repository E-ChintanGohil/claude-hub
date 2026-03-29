"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { MemoryFile } from "@/lib/scanner";
import { MarkdownContent } from "@/components/markdown-content";
import { saveMemoryAction, deleteMemoryAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Pencil, Plus, Brain, Loader, Save, X, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

const typeColors: Record<string, string> = {
  user: "text-info border-info/30",
  feedback: "text-warning border-warning/30",
  project: "text-success border-success/30",
  reference: "text-primary border-primary/30",
};

export function MemoryManager({
  memories,
  projectSlug,
}: {
  memories: MemoryFile[];
  projectSlug?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isCreating, setIsCreating] = useState(false);
  const [newFilename, setNewFilename] = useState("");
  const [newContent, setNewContent] = useState("");
  const [expandedFile, setExpandedFile] = useState<string | null>(null);
  const [editingFile, setEditingFile] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const handleSave = (filename: string, content: string) => {
    const normalizedFilename = filename.endsWith(".md") ? filename : `${filename}.md`;
    startTransition(async () => {
      try {
        await saveMemoryAction(normalizedFilename, content, projectSlug);
        setEditingFile(null);
        setIsCreating(false);
        setNewFilename("");
        setNewContent("");
        toast.success("Memory file saved");
        router.refresh();
      } catch {
        toast.error("Failed to save memory file");
      }
    });
  };

  const handleDelete = (filename: string) => {
    if (!confirm(`Delete "${filename}"? This cannot be undone.`)) return;
    startTransition(async () => {
      try {
        await deleteMemoryAction(filename, projectSlug);
        toast.success("Memory file deleted");
        router.refresh();
      } catch {
        toast.error("Failed to delete memory file");
      }
    });
  };

  const startEdit = (mem: MemoryFile) => {
    setEditingFile(mem.filename);
    setEditContent(mem.content);
    setExpandedFile(mem.filename);
  };

  const cancelEdit = () => {
    setEditingFile(null);
    setEditContent("");
  };

  const toggleExpand = (filename: string) => {
    if (editingFile === filename) return;
    setExpandedFile((prev) => (prev === filename ? null : filename));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium flex items-center gap-2">
          <Brain className="h-4 w-4" />
          Memory Files ({memories.length})
        </h3>
        <Dialog open={isCreating} onOpenChange={setIsCreating}>
          <DialogTrigger render={<Button size="sm" variant="outline" />}>
            <Plus className="h-3 w-3 mr-1" /> New
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Memory File</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="filename.md"
                value={newFilename}
                onChange={(e) => setNewFilename(e.target.value)}
              />
              <Textarea
                placeholder={`---\nname: Memory Name\ndescription: One-line description\ntype: user|feedback|project|reference\n---\n\nContent here...`}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="font-mono text-sm min-h-[300px]"
              />
              <Button
                onClick={() => handleSave(newFilename, newContent)}
                disabled={!newFilename || !newContent || isPending}
              >
                {isPending && <Loader className="h-3 w-3 animate-spin mr-1" />}
                Create
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {memories.length === 0 ? (
        <p className="text-sm text-muted-foreground">No memory files</p>
      ) : (
        <div className="space-y-3">
          {memories.map((mem) => {
            const isExpanded = expandedFile === mem.filename;
            const isEditing = editingFile === mem.filename;

            return (
              <Card key={mem.filename} className="bg-muted/50">
                <CardContent className="py-3 px-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <button
                      className="flex items-start gap-2 min-w-0 text-left"
                      onClick={() => toggleExpand(mem.filename)}
                      aria-expanded={isExpanded}
                      aria-label={`Toggle ${mem.name} details`}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium">{mem.name}</span>
                          <Badge
                            variant="outline"
                            className={`text-xs ${typeColors[mem.type] || ""}`}
                          >
                            {mem.type}
                          </Badge>
                        </div>
                        {mem.description && (
                          <p className="text-xs text-muted-foreground truncate">
                            {mem.description}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex gap-1 shrink-0">
                      {isEditing ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={cancelEdit}
                            disabled={isPending}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleSave(mem.filename, editContent)}
                            disabled={isPending || editContent === mem.content}
                          >
                            {isPending ? (
                              <Loader className="h-3 w-3 animate-spin mr-1" />
                            ) : (
                              <Save className="h-3 w-3 mr-1" />
                            )}
                            Save
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => startEdit(mem)}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-danger hover:text-danger"
                            onClick={() => handleDelete(mem.filename)}
                            disabled={isPending}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Content — edit or view */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-border">
                      {isEditing ? (
                        <Textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="font-mono text-sm min-h-[400px] bg-muted border-border"
                          autoFocus
                        />
                      ) : (
                        <MarkdownContent content={mem.content} />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
