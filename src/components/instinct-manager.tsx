"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Power,
  PowerOff,
} from "lucide-react";

const DOMAINS = [
  "code-style", "testing", "git", "debugging", "workflow", "architecture",
] as const;

const domainColors: Record<string, string> = {
  "code-style": "text-info",
  "testing": "text-success",
  "git": "text-primary",
  "debugging": "text-danger",
  "workflow": "text-warning",
  "architecture": "text-info",
};

type Instinct = {
  id: number;
  pattern: string;
  domain: string;
  confidence: number;
  project: string | null;
  is_global: number;
  enabled: number;
  source_observations: string;
  created_at: string;
  updated_at: string;
};

export function InstinctManager({
  instincts: initialInstincts,
  onReinforce,
  onWeaken,
  onToggle,
  onDelete,
  onCreate,
}: {
  instincts: Instinct[];
  onReinforce: (id: number) => Promise<void>;
  onWeaken: (id: number) => Promise<void>;
  onToggle: (id: number, enabled: boolean) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onCreate: (data: { pattern: string; domain: string; project?: string; is_global: boolean }) => Promise<void>;
}) {
  const [instincts, setInstincts] = useState(initialInstincts);
  const [showCreate, setShowCreate] = useState(false);
  const [newPattern, setNewPattern] = useState("");
  const [newDomain, setNewDomain] = useState<string>("workflow");
  const [newGlobal, setNewGlobal] = useState(false);
  const [filterDomain, setFilterDomain] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<number>>(new Set());

  const filtered = filterDomain
    ? instincts.filter((i) => i.domain === filterDomain)
    : instincts;

  const wrap = async (id: number, fn: () => Promise<void>) => {
    setPending((s) => new Set(s).add(id));
    await fn();
    setPending((s) => { const n = new Set(s); n.delete(id); return n; });
  };

  const handleCreate = async () => {
    if (!newPattern.trim()) return;
    await onCreate({ pattern: newPattern, domain: newDomain, is_global: newGlobal });
    setNewPattern("");
    setShowCreate(false);
    // Optimistic: page will revalidate
  };

  return (
    <div className="space-y-4">
      {/* Domain Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">Domain</span>
        <Badge
          variant={filterDomain === null ? "default" : "secondary"}
          className="cursor-pointer text-xs"
          onClick={() => setFilterDomain(null)}
        >
          All ({instincts.length})
        </Badge>
        {DOMAINS.map((d) => {
          const count = instincts.filter((i) => i.domain === d).length;
          if (count === 0) return null;
          return (
            <Badge
              key={d}
              variant={filterDomain === d ? "default" : "secondary"}
              className="cursor-pointer text-xs"
              onClick={() => setFilterDomain(filterDomain === d ? null : d)}
            >
              <span className={domainColors[d]}>{d}</span>
              <span className="ml-1 opacity-60">{count}</span>
            </Badge>
          );
        })}
      </div>

      {/* Create Button */}
      {!showCreate ? (
        <Button size="sm" variant="outline" onClick={() => setShowCreate(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add Instinct
        </Button>
      ) : (
        <Card className="glass-card">
          <CardContent className="pt-4 pb-4 space-y-3">
            <Input
              placeholder="Pattern: e.g. 'Always use snake_case for database columns'"
              value={newPattern}
              onChange={(e) => setNewPattern(e.target.value)}
              className="text-sm"
              autoFocus
            />
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs text-muted-foreground">Domain:</span>
              {DOMAINS.map((d) => (
                <Badge
                  key={d}
                  variant={newDomain === d ? "default" : "secondary"}
                  className="cursor-pointer text-xs"
                  onClick={() => setNewDomain(d)}
                >
                  {d}
                </Badge>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGlobal}
                  onChange={(e) => setNewGlobal(e.target.checked)}
                  className="rounded"
                />
                Global (all projects)
              </label>
              <div className="flex-1" />
              <Button size="sm" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button size="sm" onClick={handleCreate} disabled={!newPattern.trim()}>Create</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instinct List */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="pt-6 pb-6 text-center text-muted-foreground text-sm">
            {filterDomain
              ? `No instincts in domain "${filterDomain}".`
              : "No instincts learned yet. They build up as Claude observes your patterns."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((inst) => {
            const pct = Math.round(inst.confidence * 100);
            const barWidth = `${pct}%`;
            const isDisabled = !inst.enabled;
            const isPending = pending.has(inst.id);
            const sources: number[] = (() => { try { return JSON.parse(inst.source_observations); } catch { return []; } })();

            return (
              <Card
                key={inst.id}
                className={`glass-card transition-colors ${isDisabled ? "opacity-50" : "hover:bg-muted/50"}`}
              >
                <CardContent className="pt-3 pb-3">
                  <div className="flex items-start gap-3">
                    {/* Confidence Bar */}
                    <div className="flex flex-col items-center gap-1 shrink-0 w-12 pt-0.5">
                      <span className={`text-xs font-mono font-bold ${pct >= 70 ? "text-success" : pct >= 40 ? "text-warning" : "text-muted-foreground"}`}>
                        {pct}%
                      </span>
                      <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${pct >= 70 ? "bg-success" : pct >= 40 ? "bg-warning" : "bg-muted-foreground/40"}`}
                          style={{ width: barWidth }}
                        />
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Badge variant="secondary" className="text-[10px]">
                          <span className={domainColors[inst.domain] || ""}>{inst.domain}</span>
                        </Badge>
                        {inst.is_global ? (
                          <Badge variant="outline" className="text-[10px]">global</Badge>
                        ) : inst.project && (
                          <span className="text-[10px] text-muted-foreground">{inst.project}</span>
                        )}
                        {sources.length > 0 && (
                          <span className="text-[10px] text-muted-foreground/50">{sources.length} sources</span>
                        )}
                      </div>
                      <p className={`text-sm ${isDisabled ? "line-through text-muted-foreground" : "text-foreground"}`}>
                        {inst.pattern}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        disabled={isPending || inst.confidence >= 0.9}
                        onClick={() => wrap(inst.id, () => onReinforce(inst.id))}
                        title="Reinforce (+0.1)"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        disabled={isPending || inst.confidence <= 0.1}
                        onClick={() => wrap(inst.id, () => onWeaken(inst.id))}
                        title="Weaken (-0.1)"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        disabled={isPending}
                        onClick={() => wrap(inst.id, () => onToggle(inst.id, !inst.enabled))}
                        title={inst.enabled ? "Disable" : "Enable"}
                      >
                        {inst.enabled ? <Power className="h-3.5 w-3.5" /> : <PowerOff className="h-3.5 w-3.5 text-muted-foreground" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-danger hover:text-danger"
                        disabled={isPending}
                        onClick={() => wrap(inst.id, () => onDelete(inst.id))}
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
