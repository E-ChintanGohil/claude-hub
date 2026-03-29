"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Sliders, Save, Check } from "lucide-react";

const OBSERVATION_TYPES = [
  "decision", "bugfix", "feature", "refactor", "discovery", "change", "investigation",
] as const;

const CONCEPT_TAGS = [
  "how-it-works", "why-it-exists", "what-changed", "problem-solution", "gotcha", "pattern", "trade-off",
] as const;

const COMPRESSION_MODELS = [
  { value: "claude-sonnet-4-20250514", label: "Sonnet 4" },
  { value: "claude-haiku-4-5-20251001", label: "Haiku 4.5" },
] as const;

type Settings = {
  observation_limit: number;
  session_range: number;
  type_filters: string[];
  concept_filters: string[];
  include_summary: boolean;
  show_token_cost: boolean;
  compression_model: string;
};

export function MemorySettingsPanel({
  project,
  initial,
  onSave,
}: {
  project: string;
  initial: Settings | null;
  onSave: (settings: Settings) => Promise<void>;
}) {
  const [settings, setSettings] = useState<Settings>(
    initial || {
      observation_limit: 50,
      session_range: 3,
      type_filters: [],
      concept_filters: [],
      include_summary: true,
      show_token_cost: false,
      compression_model: "claude-sonnet-4-20250514",
    }
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const toggleArrayItem = (key: "type_filters" | "concept_filters", value: string) => {
    setSettings((s) => {
      const arr = s[key];
      return {
        ...s,
        [key]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value],
      };
    });
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await onSave(settings);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Sliders className="h-4 w-4" />
          Memory Injection Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Observation Limit */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Observation limit
          </label>
          <Input
            type="number"
            min={5}
            max={200}
            value={settings.observation_limit}
            onChange={(e) => {
              setSettings((s) => ({ ...s, observation_limit: parseInt(e.target.value) || 50 }));
              setSaved(false);
            }}
            className="w-24 h-8 text-sm"
          />
          <p className="text-[11px] text-muted-foreground/60">Max observations injected at session start</p>
        </div>

        {/* Session Range */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Summary range
          </label>
          <Input
            type="number"
            min={1}
            max={10}
            value={settings.session_range}
            onChange={(e) => {
              setSettings((s) => ({ ...s, session_range: parseInt(e.target.value) || 3 }));
              setSaved(false);
            }}
            className="w-24 h-8 text-sm"
          />
          <p className="text-[11px] text-muted-foreground/60">Number of recent session summaries to include</p>
        </div>

        {/* Type Filters */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Type filters
          </label>
          <div className="flex flex-wrap gap-1.5">
            {OBSERVATION_TYPES.map((type) => (
              <Badge
                key={type}
                variant={settings.type_filters.includes(type) ? "default" : "secondary"}
                className="cursor-pointer text-xs"
                onClick={() => toggleArrayItem("type_filters", type)}
              >
                {type}
              </Badge>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground/60">
            {settings.type_filters.length === 0 ? "All types included" : `Only: ${settings.type_filters.join(", ")}`}
          </p>
        </div>

        {/* Concept Filters */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Concept filters
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CONCEPT_TAGS.map((concept) => (
              <Badge
                key={concept}
                variant={settings.concept_filters.includes(concept) ? "default" : "secondary"}
                className="cursor-pointer text-xs"
                onClick={() => toggleArrayItem("concept_filters", concept)}
              >
                {concept}
              </Badge>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground/60">
            {settings.concept_filters.length === 0 ? "All concepts included" : `Only: ${settings.concept_filters.join(", ")}`}
          </p>
        </div>

        {/* Compression Model */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Compression model
          </label>
          <div className="flex gap-2">
            {COMPRESSION_MODELS.map((m) => (
              <Badge
                key={m.value}
                variant={settings.compression_model === m.value ? "default" : "secondary"}
                className="cursor-pointer text-xs"
                onClick={() => {
                  setSettings((s) => ({ ...s, compression_model: m.value }));
                  setSaved(false);
                }}
              >
                {m.label}
              </Badge>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground/60">Primary model for observation compression (falls back to Haiku)</p>
        </div>

        {/* Toggles */}
        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={settings.include_summary}
              onChange={(e) => {
                setSettings((s) => ({ ...s, include_summary: e.target.checked }));
                setSaved(false);
              }}
              className="rounded"
            />
            Include summaries
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={settings.show_token_cost}
              onChange={(e) => {
                setSettings((s) => ({ ...s, show_token_cost: e.target.checked }));
                setSaved(false);
              }}
              className="rounded"
            />
            Show token cost
          </label>
        </div>

        {/* Save */}
        <Button size="sm" onClick={handleSave} disabled={saving}>
          {saved ? <Check className="h-3.5 w-3.5 mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
          {saving ? "Saving..." : saved ? "Saved" : "Save Settings"}
        </Button>
      </CardContent>
    </Card>
  );
}
