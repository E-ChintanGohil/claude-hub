"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  FolderOpen,
  CheckSquare,
  FileCode,
  Brain,
  Network,
  Search,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { globalSearch, type SearchResult } from "@/lib/actions";

const categoryIcons: Record<SearchResult["category"], typeof FolderOpen> = {
  project: FolderOpen,
  task: CheckSquare,
  "claude-md": FileCode,
  memory: Brain,
  architecture: Network,
};

const categoryLabels: Record<SearchResult["category"], string> = {
  project: "Projects",
  task: "Tasks",
  "claude-md": "CLAUDE.md",
  memory: "Memory",
  architecture: "Architecture",
};

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const activeResultRef = useRef<HTMLButtonElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Cmd+K listener
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Reset on open + focus input
  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setActiveIndex(0);
      // Focus needs a frame delay for the portal to mount
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  // Debounced search
  const search = useCallback((q: string) => {
    clearTimeout(timerRef.current);
    if (q.length < 2) {
      setResults([]);
      return;
    }
    timerRef.current = setTimeout(() => {
      startTransition(async () => {
        const r = await globalSearch(q);
        setResults(r);
        setActiveIndex(0);
      });
    }, 200);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    search(value);
  };

  const navigate = (result: SearchResult) => {
    setOpen(false);
    router.push(result.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      navigate(results[activeIndex]);
    }
  };

  useEffect(() => {
    activeResultRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  // Group results by category
  const grouped = results.reduce(
    (acc, r) => {
      (acc[r.category] ||= []).push(r);
      return acc;
    },
    {} as Record<string, SearchResult[]>
  );

  // Flat list for keyboard nav indexing
  let flatIndex = 0;

  if (!mounted) return null;

  const palette = (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[100] transition-all duration-200 ${
          open
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        style={{
          backgroundColor: "oklch(0.10 0.01 55 / 0.5)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
        }}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      {/* Command palette panel */}
      <div
        className={`fixed inset-0 z-[101] flex justify-center pointer-events-none ${
          open ? "" : "hidden"
        }`}
        style={{ paddingTop: "min(20vh, 160px)" }}
      >
        <div
          className={`pointer-events-auto w-full max-w-xl mx-4 h-fit transition-all duration-200 ease-out ${
            open
              ? "opacity-100 scale-100 translate-y-0"
              : "opacity-0 scale-[0.96] -translate-y-2"
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Search"
        >
          <div className="command-palette-glass rounded-xl overflow-hidden shadow-2xl">
            {/* Search input */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50">
              <Search className="h-5 w-5 text-muted-foreground shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Search Claude Hub..."
                className="flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground/60 outline-none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-border/50 bg-muted/50 px-1.5 py-0.5 text-[10px] text-muted-foreground font-mono">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[min(50vh,400px)] overflow-y-auto overscroll-contain">
              {/* Type hint */}
              {query.length === 0 && (
                <div className="px-4 py-8 text-sm text-center text-muted-foreground/60">
                  Search projects, tasks, memory, architecture...
                </div>
              )}

              {query.length === 1 && (
                <div className="px-4 py-8 text-sm text-center text-muted-foreground/60">
                  Type one more character to search
                </div>
              )}

              {/* Loading */}
              {isPending && query.length >= 2 && (
                <div className="px-4 py-8 text-sm text-center text-muted-foreground/60">
                  <span className="inline-block animate-pulse">
                    Searching...
                  </span>
                </div>
              )}

              {/* No results */}
              {results.length === 0 &&
                query.length >= 2 &&
                !isPending && (
                  <div className="px-4 py-8 text-sm text-center text-muted-foreground/60">
                    No results for &ldquo;{query}&rdquo;
                  </div>
                )}

              {/* Grouped results */}
              {Object.entries(grouped).map(([category, items]) => {
                const Icon =
                  categoryIcons[category as SearchResult["category"]];
                const label =
                  categoryLabels[category as SearchResult["category"]];

                return (
                  <div key={category} className="py-1.5">
                    <div className="flex items-center gap-2 px-4 py-1.5">
                      <Icon className="h-3 w-3 text-muted-foreground/60" />
                      <span className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
                        {label}
                      </span>
                    </div>
                    {items.map((result) => {
                      const idx = flatIndex++;
                      const isActive = idx === activeIndex;
                      const ResultIcon =
                        categoryIcons[
                          result.category as SearchResult["category"]
                        ];

                      return (
                        <button
                          key={`${result.href}-${idx}`}
                          ref={isActive ? activeResultRef : undefined}
                          onClick={() => navigate(result)}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={`w-full text-left px-4 py-2.5 mx-0 text-sm transition-colors flex items-center gap-3 ${
                            isActive
                              ? "bg-accent/80 text-accent-foreground"
                              : "text-foreground/80 hover:bg-muted/50"
                          }`}
                        >
                          <ResultIcon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? "text-accent-foreground/70"
                                : "text-muted-foreground/50"
                            }`}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="truncate font-medium text-[13px]">
                              {result.title}
                            </div>
                            <div className="truncate text-xs text-muted-foreground/70">
                              {result.subtitle}
                            </div>
                          </div>
                          {isActive && (
                            <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Footer hints */}
            {results.length > 0 && (
              <div className="flex items-center gap-4 px-4 py-2 border-t border-border/50 text-[11px] text-muted-foreground/50">
                <span className="inline-flex items-center gap-1">
                  <ArrowUp className="h-3 w-3" />
                  <ArrowDown className="h-3 w-3" />
                  navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <CornerDownLeft className="h-3 w-3" />
                  open
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="font-mono text-[10px]">esc</kbd>
                  close
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );

  return createPortal(palette, document.body);
}
