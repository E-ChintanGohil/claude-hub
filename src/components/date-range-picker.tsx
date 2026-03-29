"use client";

import { useState, useRef, useEffect } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import { format, subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { Calendar, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import "react-day-picker/style.css";

const PRESETS = [
  { label: "Today", from: () => new Date(), to: () => new Date() },
  { label: "Yesterday", from: () => subDays(new Date(), 1), to: () => subDays(new Date(), 1) },
  { label: "Last 3 days", from: () => subDays(new Date(), 2), to: () => new Date() },
  { label: "Last 7 days", from: () => subDays(new Date(), 6), to: () => new Date() },
  { label: "Last 30 days", from: () => subDays(new Date(), 29), to: () => new Date() },
  { label: "This month", from: () => startOfMonth(new Date()), to: () => new Date() },
  { label: "Last month", from: () => startOfMonth(subMonths(new Date(), 1)), to: () => endOfMonth(subMonths(new Date(), 1)) },
] as const;

export function DateRangePicker({
  value,
  onChange,
  className = "",
}: {
  value: { from: string; to: string; label?: string };
  onChange: (range: { from: string; to: string; label?: string }) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<DateRange | undefined>(
    value.from ? { from: new Date(value.from + "T00:00:00"), to: new Date(value.to + "T00:00:00") } : undefined
  );
  const ref = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const displayLabel = value.label || (
    value.from === value.to
      ? format(new Date(value.from + "T00:00:00"), "MMM d, yyyy")
      : `${format(new Date(value.from + "T00:00:00"), "MMM d")} - ${format(new Date(value.to + "T00:00:00"), "MMM d, yyyy")}`
  );

  const applyPreset = (preset: typeof PRESETS[number]) => {
    const from = format(preset.from(), "yyyy-MM-dd");
    const to = format(preset.to(), "yyyy-MM-dd");
    setSelected({ from: preset.from(), to: preset.to() });
    onChange({ from, to, label: preset.label });
    setOpen(false);
  };

  const handleSelect = (range: DateRange | undefined) => {
    setSelected(range);
    if (range?.from && range?.to) {
      onChange({
        from: format(range.from, "yyyy-MM-dd"),
        to: format(range.to, "yyyy-MM-dd"),
      });
    }
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted border border-border hover:border-border/80 hover:bg-muted/80 transition-colors text-sm text-foreground"
      >
        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs">{displayLabel}</span>
        <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-popover border border-border rounded-xl shadow-xl flex overflow-hidden animate-in fade-in-0 zoom-in-95">
          {/* Presets sidebar */}
          <div className="w-36 border-r border-border p-2 space-y-0.5">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider px-2 py-1">Quick Select</p>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => applyPreset(preset)}
                className={`w-full text-left text-xs px-2 py-1.5 rounded-md transition-colors ${
                  value.label === preset.label
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Calendar */}
          <div className="p-3">
            <DayPicker
              mode="range"
              selected={selected}
              onSelect={handleSelect}
              numberOfMonths={2}
              showOutsideDays
              classNames={{
                root: "text-foreground",
                months: "flex gap-4",
                month_caption: "text-xs font-medium text-foreground mb-2 text-center",
                nav: "flex items-center justify-between mb-2",
                button_previous: "h-6 w-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground",
                button_next: "h-6 w-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground",
                weekdays: "grid grid-cols-7",
                weekday: "text-[10px] text-muted-foreground text-center py-1",
                weeks: "grid gap-0.5",
                week: "grid grid-cols-7",
                day: "h-7 w-7 text-[11px] flex items-center justify-center rounded-md transition-colors",
                day_button: "h-7 w-7 flex items-center justify-center rounded-md hover:bg-muted transition-colors text-foreground",
                selected: "bg-primary text-primary-foreground hover:bg-primary",
                range_start: "bg-primary text-primary-foreground rounded-l-md",
                range_end: "bg-primary text-primary-foreground rounded-r-md",
                range_middle: "bg-primary/20 text-foreground",
                today: "font-bold text-primary",
                outside: "text-muted-foreground/30",
                disabled: "text-muted-foreground/20",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
