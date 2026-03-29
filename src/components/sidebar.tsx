"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  CheckSquare,
  FolderOpen,
  Settings,
  FileText,
  BookOpen,
  Brain,
  BarChart3,
  Menu,
  Search,
  ChevronsLeft,
  ChevronsRight,
  Sun,
  Moon,
  Lightbulb,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import { Breadcrumbs } from "@/components/breadcrumbs";

const STORAGE_KEY = "sidebar-collapsed";
const THEME_KEY = "theme";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/memory", label: "Memory", icon: Brain },
  { href: "/instincts", label: "Instincts", icon: Lightbulb },
  { href: "/sprints", label: "Sprints", icon: Layers },
  { href: "/retro", label: "Weekly Review", icon: BarChart3 },
  { href: "/logs", label: "Logs", icon: FileText },
  { href: "/guide", label: "Guide", icon: BookOpen },
];

function openGlobalSearch() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
}

function useTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = stored === "dark" || (!stored && prefersDark);
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
  };

  return { dark, toggle };
}

function NavContent({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();
  const { dark, toggle: toggleTheme } = useTheme();

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className={`py-6 ${collapsed ? "px-0 flex justify-center" : "px-5"}`}>
          <span className="font-display text-xl tracking-tight text-foreground">
            {collapsed ? "C" : "Claude Hub"}
          </span>
        </div>

        <div className={`border-t border-sidebar-border ${collapsed ? "mx-2" : "mx-4"} mb-4`} />

        {/* Search trigger */}
        <div className={`pb-3 ${collapsed ? "px-1.5" : "px-3"}`}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    onClick={openGlobalSearch}
                    className="flex items-center justify-center w-full h-8 rounded-md text-sm transition-colors text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="Search"
                  />
                }
              >
                <Search className="h-4 w-4" />
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>Search</TooltipContent>
            </Tooltip>
          ) : (
            <button
              onClick={openGlobalSearch}
              className="flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors text-muted-foreground hover:bg-muted hover:text-foreground w-full"
            >
              <Search className="h-4 w-4" />
              <span className="flex-1 text-left">Search</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground font-mono">
                <span className="text-xs">&#8984;</span>K
              </kbd>
            </button>
          )}
        </div>

        {/* Nav items */}
        <nav className={`flex-1 py-1 space-y-0.5 ${collapsed ? "px-1.5" : "px-3"}`}>
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            const linkContent = (
              <Link
                href={item.href}
                className={`flex items-center ${collapsed ? "justify-center" : "gap-3"} ${collapsed ? "px-0" : "px-3"} py-2 text-sm rounded-md transition-all duration-150 ${
                  isActive
                    ? "bg-accent text-accent-foreground font-medium border-l-[3px] border-primary -ml-[3px]"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-0.5 nav-weight-transition"
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && item.label}
              </Link>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger render={linkContent} />
                  <TooltipContent side="right" sideOffset={8}>{item.label}</TooltipContent>
                </Tooltip>
              );
            }

            return <div key={item.href}>{linkContent}</div>;
          })}
        </nav>

        {/* Theme toggle + Version */}
        <div className={`py-3 ${collapsed ? "px-1.5 flex justify-center" : "px-3 flex items-center justify-between"}`}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    onClick={toggleTheme}
                    className="flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground/60 hover:text-foreground hover:bg-muted transition-colors"
                    aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                  />
                }
              >
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>
                {dark ? "Light mode" : "Dark mode"}
              </TooltipContent>
            </Tooltip>
          ) : (
            <>
              <span className="text-xs text-muted-foreground/40">v0.1.0</span>
              <button
                onClick={toggleTheme}
                className="flex items-center gap-2 px-2 py-1 rounded-md text-xs text-muted-foreground/60 hover:text-foreground hover:bg-muted transition-colors"
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {dark ? "Light" : "Dark"}
              </button>
            </>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}

function MobileNavContent() {
  const pathname = usePathname();
  const { dark, toggle: toggleTheme } = useTheme();

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-6">
        <span className="font-display text-xl tracking-tight text-foreground">
          Claude Hub
        </span>
      </div>
      <div className="mx-4 mb-4 border-t border-sidebar-border" />
      <div className="px-3 pb-3">
        <button
          onClick={openGlobalSearch}
          className="flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors text-muted-foreground hover:bg-muted hover:text-foreground w-full"
        >
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Search</span>
          <kbd className="inline-flex items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground font-mono">
            <span className="text-xs">&#8984;</span>K
          </kbd>
        </button>
      </div>
      <nav className="flex-1 px-3 py-1 space-y-0.5">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-all duration-150 ${
                isActive
                  ? "bg-accent text-accent-foreground font-medium border-l-[3px] border-primary -ml-[3px]"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-0.5 nav-weight-transition"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-3 py-3 flex items-center justify-between">
        <span className="text-xs text-muted-foreground/40">v0.1.0</span>
        <button
          onClick={toggleTheme}
          className="flex items-center gap-2 px-2 py-1 rounded-md text-xs text-muted-foreground/60 hover:text-foreground hover:bg-muted transition-colors"
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          {dark ? "Light" : "Dark"}
        </button>
      </div>
    </div>
  );
}

export function Sidebar({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  // Load collapsed state from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "true") setCollapsed(true);
    setMounted(true);
  }, []);

  // Close mobile sheet on navigation
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  };

  return (
    <div className="flex h-screen">
      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex flex-col glass-sidebar flex-shrink-0 transition-[width] duration-250 ease-in-out overflow-hidden relative"
        style={{ width: mounted ? (collapsed ? 48 : 240) : 240 }}
      >
        <NavContent collapsed={mounted && collapsed} />
        {/* Collapse toggle */}
        <button
          onClick={toggleCollapsed}
          className="absolute bottom-3 right-2 p-1 rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted transition-colors"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronsRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronsLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {/* Mobile header + sheet */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden flex items-center gap-3 px-4 py-3 bg-sidebar border-b border-sidebar-border">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={<Button variant="ghost" size="icon" />}
            >
              <Menu className="h-5 w-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-60 p-0 bg-sidebar border-sidebar-border">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <MobileNavContent />
            </SheetContent>
          </Sheet>
          <span className="font-display text-base flex-1">Claude Hub</span>
          <MobileSearchTrigger />
        </header>

        <main className="flex-1 overflow-auto p-6 lg:p-8">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}

function MobileSearchTrigger() {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={openGlobalSearch}
      aria-label="Search"
    >
      <Search className="h-4 w-4" />
    </Button>
  );
}
