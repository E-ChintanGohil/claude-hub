"use client";

import {
  Terminal,
  Users,
  Paintbrush,
  GitBranch,
  Brain,
  BookOpen,
  Code,
  Shield,
  Layout,
  Database,
  TestTube,
  Cloud,
  Briefcase,
  Sparkles,
  Search,
  FileText,
  Lightbulb,
  CheckCircle,
  Clock,
  Layers,
  Eye,
  MessageSquare,
  Palette,
  Play,
  Star,
  RefreshCw,
  FolderOpen,
  Lock,
  Activity,
  BarChart3,
  Zap,
  Info,
  AlertTriangle,
  Globe,
  Wrench,
  Cpu,
  Server,
  ArrowRight,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

// ---------------------------------------------------------------------------
// Shared card components
// ---------------------------------------------------------------------------

function SkillCard({
  command,
  description,
  when,
  tip,
  comingSoon,
}: {
  command: string;
  description: string;
  when: string;
  tip?: string;
  comingSoon?: boolean;
}) {
  return (
    <Card className={`glass-card-interactive hover:bg-muted/50 transition-colors hover-lift press-feedback${comingSoon ? " opacity-60" : ""}`}>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-center gap-2 mb-2">
          <code className="text-sm font-mono font-semibold text-primary">
            {command}
          </code>
          {comingSoon && (
            <Badge variant="outline" className="text-[10px] text-muted-foreground border-border">
              Coming Soon
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
        <p className="text-xs text-muted-foreground mt-2">
          <span className="font-medium">When:</span> {when}
        </p>
        {tip && (
          <p className="text-xs text-primary/60 mt-1">
            <span className="font-medium">Tip:</span> {tip}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function AgentCard({
  name,
  trigger,
  tip,
  color = "text-muted-foreground",
}: {
  name: string;
  trigger: string;
  tip?: string;
  color?: string;
}) {
  return (
    <Card className="glass-card-interactive hover:bg-muted/50 transition-colors hover-lift" size="sm">
      <CardContent className="pt-3 pb-3">
        <p className="text-sm font-semibold text-foreground">{name}</p>
        <p className="text-[11px] text-muted-foreground mt-1">{trigger}</p>
        {tip && (
          <p className="text-[11px] text-primary/60 mt-1">{tip}</p>
        )}
      </CardContent>
    </Card>
  );
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground mt-6 mb-3">
      {children}
    </h3>
  );
}

function BPSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {children}
      </div>
    </div>
  );
}

function BPCard({
  cmd,
  tip,
  example,
}: {
  cmd: string;
  tip: string;
  example: string;
}) {
  return (
    <Card className="glass-card hover:bg-muted/50 transition-colors hover-lift">
      <CardContent className="pt-3 pb-3">
        <code className="text-xs font-mono font-semibold text-primary">{cmd}</code>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{tip}</p>
        <pre className="mt-2 text-[10px] text-muted-foreground/80 bg-muted rounded-md p-2.5 overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed border border-border">
          {example}
        </pre>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function GuidePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display">Guide</h1>
        <p className="text-sm text-muted-foreground mt-1">
          How to use your Claude Code tools, agents, and workflows effectively.
        </p>
      </div>

      <Tabs defaultValue={0}>
        <TabsList variant="line" className="flex-wrap">
          <TabsTrigger value={0} className="gap-1.5">
            <Terminal className="h-3.5 w-3.5" />
            Skills
          </TabsTrigger>
          <TabsTrigger value={1} className="gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Agents
          </TabsTrigger>
          <TabsTrigger value={2} className="gap-1.5">
            <Paintbrush className="h-3.5 w-3.5" />
            Design
          </TabsTrigger>
          <TabsTrigger value={3} className="gap-1.5">
            <GitBranch className="h-3.5 w-3.5" />
            Workflow
          </TabsTrigger>
          <TabsTrigger value={4} className="gap-1.5">
            <Brain className="h-3.5 w-3.5" />
            Memory
          </TabsTrigger>
          <TabsTrigger value={5} className="gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            Best Practices
          </TabsTrigger>
        </TabsList>

        {/* ---- Skills & Commands ---- */}
        <TabsContent value={0} className="mt-4">
          <SectionHeader>Project Setup &amp; Indexing</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/project-init" description="Generates architecture index (file-map, function-map, db-structure, api-map) for a project." when="First session in any new project." tip="Run once, then use /refresh-index for updates." />
            <SkillCard command="/refresh-index" description="Updates architecture index incrementally without full re-init." when="After creating new files, functions, or tables." tip="Run after major refactors or new features." />
            <SkillCard command="/folder-docs" description="Generates per-directory CLAUDE.md files with module purpose, key files, patterns, and git activity." when="Onboarding to large projects or monorepos." tip="Run '/folder-docs refresh' to update activity timelines." />
            <SkillCard command="/dep-check" description="Dependency audit: security vulnerabilities, outdated packages, unused deps, duplicates." when="Periodically or before releases." />
            <SkillCard command="/health-check" description="Tests full Claude Code setup: hooks, memory, architecture index, services." when="After initial setup or when things feel off." tip="Verifies everything works end-to-end." />
          </div>

          <SectionHeader>Planning &amp; Execution</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/autoplan" description="Three-stage auto-planning: scope → design → engineering review. Resolves mechanical decisions silently, only surfaces taste decisions." when="Before complex features that need planning." tip="Saves 10+ minutes of back-and-forth." />
            <SkillCard command="/story" description="Breaks large features into atomic stories with acceptance criteria, tracked as tasks in claude-hub." when="Before medium-to-large features." tip="Each story = one session, independently testable." />
            <SkillCard command="/sprint" description="Parallel sprint system: multiple Claude sessions work simultaneously with file-level conflict prevention." when="After /story creates 3+ stories." tip="Use sprint_claim MCP tool in each session." />
            <SkillCard command="/simplify" description="Reviews changed code for reuse, quality, and efficiency, then fixes issues found." when="After writing code that feels over-engineered." />
          </div>

          <SectionHeader>Code Quality &amp; Review</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/pre-pr" description="Pre-PR checklist: runs tests, lint, typecheck, then reviews security, correctness, performance." when="Before every pull request." tip="Fix all issues before opening PR." />
            <SkillCard command="/two-stage-review" description="Stage 1 checks spec compliance (right thing?), Stage 2 checks code quality (built well?). Blocks on spec drift." when="After completing spec-heavy features." tip="Use instead of /pre-pr when spec accuracy matters." />
            <SkillCard command="/fix-bug" description="Structured fix: understand, locate, write regression test FIRST, fix, verify." when="Any bug fix." tip="Always write the failing test before the fix." />
            <SkillCard command="/codex" description="Cross-model code review: gets independent second opinion from a different AI model." when="Critical code paths: auth, payments, data." tip="Catches single-model blind spots." />
          </div>

          <SectionHeader>Safety &amp; Security</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/careful" description="Blocks destructive commands: rm -rf, DROP TABLE, force-push, reset --hard, chmod 777." when="Always active globally." tip="Bypass with ! prefix when you genuinely need it." />
            <SkillCard command="/shield" description="Scans settings.json, hooks, MCP configs, CLAUDE.md for injection attacks, secrets, permission issues." when="After setup changes, new MCP servers, or cloning repos." tip="Run weekly as a hygiene check." />
            <SkillCard command="/freeze" description="Locks file edits to a specific directory. Prevents Claude from modifying unrelated files." when="During debugging sessions." tip="Pair with /unfreeze to release." />
          </div>

          <SectionHeader>Memory &amp; Context</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/recall" description="Hybrid search across all session history: FTS5 keyword + ChromaDB vector + concept filters." when="Need context from past sessions." tip="Use concept:gotcha or concept:trade-off for targeted search." />
            <SkillCard command="/endless" description="Context cycling: assesses depth, saves state, generates resume prompt for seamless /clear." when="At ~50 tool calls, or when session feels long." tip="Auto-triggered at ~60 calls by CLAUDE.md rules." />
            <SkillCard command="/retro" description="Weekly metrics: per-project breakdowns, shipping streaks, concept/instinct stats, trends." when="End of week for retrospective." tip="Also at hub.claude:3456/retro" />
          </div>

          <SectionHeader>Testing &amp; Monitoring</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/browse" description="Structured browser QA with auto cookie import from Chrome/Arc/Brave/Edge for authenticated testing." when="Testing authenticated flows in real browser." tip="Cookies imported automatically via claude-hub API." />
            <SkillCard command="/canary" description="Post-deploy monitoring: checks console errors, regressions, key user flows." when="After every production deployment." tip="Provide URL: '/canary https://myapp.com'" />
          </div>

          <SectionHeader>Automation &amp; Scheduling</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <SkillCard command="/loop" description="Runs a prompt or slash command on a recurring interval (e.g. /loop 5m /canary)." when="Polling for status, monitoring deploys, recurring checks." tip="Defaults to 10m interval. Use '5m' for faster." />
            <SkillCard command="/schedule" description="Create cron-scheduled remote agents that run automatically." when="Recurring automated tasks: nightly builds, weekly audits." />
          </div>
        </TabsContent>

        {/* ---- Specialized Agents ---- */}
        <TabsContent value={1} className="mt-4">
          <Card className="glass-card mb-4">
            <CardContent className="flex items-start gap-2 pt-3 pb-3">
              <Info className="h-4 w-4 text-info shrink-0 mt-0.5" />
              <p className="text-xs text-foreground/80">
                Agents are auto-selected based on task context. Force one by saying{" "}
                <code className="text-primary">&quot;use the [Agent Name] for this&quot;</code>.
              </p>
            </CardContent>
          </Card>

          <SectionHeader>Code Quality</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AgentCard name="Code Reviewer" trigger="Auto: after completing features or fixes" tip="Run after every feature, not just big ones." />
            <AgentCard name="Reality Checker" trigger="Auto: before production release" tip="Use when you think something is 'done'." />
            <AgentCard name="Evidence Collector" trigger="Auto: when visual QA is needed" tip="Expects screenshot proof. Finds 3-5 issues." />
            <AgentCard name="Security Engineer" trigger="Auto: touching auth, payments, user data" tip="Now has 8/10 confidence gate + false-positive filters." />
          </div>

          <SectionHeader>Architecture</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AgentCard name="Software Architect" trigger="System design, domain modeling, trade-offs" tip="Use for decisions affecting multiple services." />
            <AgentCard name="Backend Architect" trigger="API design, DB architecture, microservices" tip="Use when designing new endpoints or schema." />
            <AgentCard name="UX Architect" trigger="CSS systems, technical UX foundations" />
          </div>

          <SectionHeader>Frontend &amp; UI</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AgentCard name="Frontend Developer" trigger="React/Vue/Angular implementation, performance" />
            <AgentCard name="Senior Developer" trigger="Laravel/Livewire/FluxUI, advanced CSS, Three.js" />
            <AgentCard name="UI Designer" trigger="Visual design systems, component libraries" />
            <AgentCard name="Accessibility Auditor" trigger="WCAG compliance, screen reader testing" />
          </div>

          <SectionHeader>Database &amp; Performance</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AgentCard name="Database Optimizer" trigger="Auto: complex queries or migrations" tip="Always use for any new migration." />
            <AgentCard name="Performance Benchmarker" trigger="Measuring and improving system performance" />
          </div>

          <SectionHeader>Testing</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AgentCard name="API Tester" trigger="API validation, performance testing" />
            <AgentCard name="Test Results Analyzer" trigger="Analyzing patterns after test runs" />
          </div>

          <SectionHeader>DevOps</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AgentCard name="DevOps Automator" trigger="CI/CD pipelines, infrastructure automation" />
            <AgentCard name="SRE" trigger="SLOs, error budgets, observability, reliability" />
            <AgentCard name="Infrastructure Maintainer" trigger="System reliability, performance ops" />
            <AgentCard name="Incident Response Commander" trigger="Production incidents, post-mortems" />
          </div>

          <SectionHeader>Project Management</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AgentCard name="Senior Project Manager" trigger="Converting specs to tasks, realistic scope" />
            <AgentCard name="Project Shepherd" trigger="Cross-functional coordination, timelines" />
            <AgentCard name="Sprint Prioritizer" trigger="Agile planning, feature prioritization" />
            <AgentCard name="Jira Workflow Steward" trigger="Jira-linked Git workflows, traceable commits" />
          </div>

          <SectionHeader>Specialized</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AgentCard name="AI Engineer" trigger="ML models, AI features, data pipelines" />
            <AgentCard name="Data Engineer" trigger="ETL, Spark, dbt, streaming systems" />
            <AgentCard name="MCP Builder" trigger="Building Model Context Protocol servers" />
            <AgentCard name="Technical Writer" trigger="Developer docs, API references, tutorials" />
            <AgentCard name="Document Generator" trigger="PDF, PPTX, DOCX, XLSX generation" />
            <AgentCard name="Compliance Auditor" trigger="SOC 2, ISO 27001, HIPAA, PCI-DSS" />
            <AgentCard name="Rapid Prototyper" trigger="Ultra-fast POC/MVP creation" />
            <AgentCard name="Git Workflow Master" trigger="Branching strategies, rebasing, CI workflows" />
          </div>
        </TabsContent>

        {/* ---- Design Commands ---- */}
        <TabsContent value={2} className="mt-4">
          <Card className="glass-card mb-4">
            <CardContent className="flex items-start gap-2 pt-3 pb-3">
              <Palette className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <p className="text-xs text-foreground/80">
                Typical workflow:{" "}
                <code className="text-primary">/frontend-design</code>{" "}
                <ArrowRight className="inline h-3 w-3 mx-0.5 opacity-40" />
                <code className="text-primary">/critique</code>{" "}
                <ArrowRight className="inline h-3 w-3 mx-0.5 opacity-40" />
                fix{" "}
                <ArrowRight className="inline h-3 w-3 mx-0.5 opacity-40" />
                <code className="text-primary">/polish</code>{" "}
                <ArrowRight className="inline h-3 w-3 mx-0.5 opacity-40" />
                <code className="text-primary">/audit</code>
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { cmd: "/frontend-design", desc: "Create distinctive, production-grade frontend with high design quality. Avoids generic AI aesthetics." },
              { cmd: "/critique", desc: "UX evaluation: visual hierarchy, information architecture, emotional resonance. Actionable feedback." },
              { cmd: "/polish", desc: "Final quality pass: alignment, spacing, consistency. Separates good from great." },
              { cmd: "/audit", desc: "Comprehensive audit: accessibility, performance, theming, responsive design. Severity ratings." },
              { cmd: "/bolder", desc: "Amplify safe or boring designs. Increases visual impact while maintaining usability." },
              { cmd: "/quieter", desc: "Tone down aggressive designs. Reduces intensity while keeping design quality." },
              { cmd: "/animate", desc: "Add purposeful animations, micro-interactions, and motion effects that improve UX." },
              { cmd: "/delight", desc: "Add joy, personality, and unexpected touches that make interfaces memorable." },
              { cmd: "/colorize", desc: "Add strategic color to monochromatic interfaces. More engaging and expressive." },
              { cmd: "/adapt", desc: "Make designs work across screen sizes, devices, and platforms consistently." },
              { cmd: "/normalize", desc: "Match design to your design system for consistency across components." },
              { cmd: "/distill", desc: "Strip unnecessary complexity. Simple, powerful, and clean." },
              { cmd: "/extract", desc: "Extract reusable components, tokens, and patterns into your design system." },
              { cmd: "/clarify", desc: "Improve UX copy, error messages, labels, and instructions." },
              { cmd: "/harden", desc: "Error handling, i18n support, text overflow, edge case management." },
              { cmd: "/optimize", desc: "Loading speed, rendering, animations, images, and bundle size." },
              { cmd: "/onboard", desc: "Design onboarding flows, empty states, and first-time user experiences." },
              { cmd: "/teach-impeccable", desc: "One-time setup: gathers design context for your project. Run once." },
            ].map((item) => (
              <Card key={item.cmd} className="glass-card-interactive hover:bg-muted/50 transition-colors hover-lift press-feedback" size="sm">
                <CardContent className="pt-3 pb-3">
                  <code className="text-sm font-mono font-semibold text-primary">
                    {item.cmd}
                  </code>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ---- Workflow Rules ---- */}
        <TabsContent value={3} className="mt-4">
          <Card className="glass-card mb-4">
            <CardContent className="flex items-start gap-2 pt-3 pb-3">
              <Info className="h-4 w-4 text-info shrink-0 mt-0.5" />
              <p className="text-xs text-foreground/80">
                These rules are automatic. Knowing them helps you understand why Claude behaves the way it does.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { icon: Layout, title: "Mandatory Planning", desc: "Claude presents a numbered plan before coding. Trivial changes (typo, single-line fix) proceed immediately without approval." },
              { icon: Search, title: "Clarify Before Acting", desc: "Vague requests like 'fix the auth' get 1-2 clarifying questions first. Specific requests proceed immediately." },
              { icon: Lightbulb, title: "Pattern Recognition", desc: "Claude can hypothesize from recognized patterns but always verifies before proposing a fix. No blind guessing." },
              { icon: Zap, title: "Architecture Index First", desc: "Checks file-map.md, function-map.md, db-structure.md before scanning source files. Saves tokens." },
              { icon: Clock, title: "Auto Work Logging", desc: "Every completed task is logged to .claude/logs/YYYY-MM-DD.md with files changed, description, and status." },
              { icon: FolderOpen, title: "Auto Project Setup", desc: "First session in any project auto-generates architecture index if missing. Checks for staleness on existing indexes." },
              { icon: GitBranch, title: "Git Safety", desc: "Never pushes without explicit approval. Never amends unless asked. Uses conventional commit messages (fix:, feat:, etc.)." },
              { icon: CheckCircle, title: "Verification", desc: "Always runs tests and linters after code changes if configured in the project." },
              { icon: Cpu, title: "Token Efficiency", desc: "In large contexts, switches to dense mode: abbreviated refs (fn/comp/cfg), symbol shorthand (→/+/-/~), collapsed paths, structured status over prose." },
            ].map((rule) => (
              <Card key={rule.title} className="glass-card hover:bg-muted/50 transition-colors hover-lift">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-md bg-info/10 p-2">
                      <rule.icon className="h-4 w-4 text-info" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{rule.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{rule.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <SectionHeader>Proactive Automation</SectionHeader>
          <Card className="glass-card mb-4">
            <CardContent className="flex items-start gap-2 pt-3 pb-3">
              <Zap className="h-4 w-4 text-warning shrink-0 mt-0.5" />
              <p className="text-xs text-foreground/80">
                These behaviors are <strong>automatic</strong>. Claude does them without being asked.
              </p>
            </CardContent>
          </Card>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { icon: Lightbulb, color: "text-warning", bg: "bg-warning/10", title: "Auto-Create Instincts", desc: "When you correct Claude ('don't do X', 'always use Y'), it saves an instinct at 0.5 confidence. Reinforces on confirmation, weakens on contradiction." },
              { icon: Layers, color: "text-primary", bg: "bg-primary/10", title: "Auto-Suggest /story", desc: "When a feature would touch 4+ files, Claude suggests breaking it into stories first. Won't nag for simple changes." },
              { icon: Play, color: "text-info", bg: "bg-info/10", title: "Auto-Suggest /sprint", desc: "After creating 3+ stories for a project, Claude suggests parallelizing with a sprint. Suggests once, doesn't repeat." },
              { icon: CheckCircle, color: "text-success", bg: "bg-success/10", title: "Auto-Create Tasks", desc: "Phrases like 'we should', 'later', 'TODO', 'remind me' auto-create tasks in claude-hub. Out-of-scope issues also become tasks." },
              { icon: AlertTriangle, color: "text-danger", bg: "bg-danger/10", title: "Auto-Monitor Context", desc: "At ~40 tool calls: warns. At ~60: saves state and generates a resume prompt. Prevents context crashes before they happen." },
              { icon: RefreshCw, color: "text-info", bg: "bg-info/10", title: "Auto-Reinforce Patterns", desc: "When Claude notices itself doing something 3+ times (naming, structure, style), it considers creating an instinct for the pattern." },
            ].map((item) => (
              <Card key={item.title} className="glass-card hover:bg-muted/50 transition-colors hover-lift">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 rounded-md ${item.bg} p-2`}>
                      <item.icon className={`h-4 w-4 ${item.color}`} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ---- Memory System ---- */}
        <TabsContent value={4} className="mt-4">
          <Card className="glass-card mb-4">
            <CardContent className="flex items-start gap-2 pt-3 pb-3">
              <Info className="h-4 w-4 text-success shrink-0 mt-0.5" />
              <p className="text-xs text-foreground/80">
                Memory system is live. Hooks capture observations automatically when claude-hub is running.
                Browse at <code className="text-primary">hub.claude:3456/memory</code>. Search with <code className="text-primary">/recall</code>.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { icon: Eye, color: "text-info", bg: "bg-info/10", title: "Auto-Capture", desc: "Every tool Claude uses is automatically captured: file reads, writes, searches, commands. Raw observations stored with full context." },
              { icon: Sparkles, color: "text-primary", bg: "bg-primary/10", title: "AI Compression", desc: "Multi-provider: tries Sonnet first, falls back to Haiku. Extracts concepts from a defined taxonomy (how-it-works, why-it-exists, what-changed, problem-solution, gotcha, pattern, trade-off)." },
              { icon: Brain, color: "text-success", bg: "bg-success/10", title: "Configurable Injection", desc: "Per-project settings: observation limit, session range, type/concept filters, compression model. Configure at Project > Settings > Memory Injection Settings." },
              { icon: Search, color: "text-warning", bg: "bg-warning/10", title: "Hybrid Search", desc: "FTS5 keyword + ChromaDB vector search with concept filter. Find 'auth stuff' even when you said 'JWT login handler'. Use /recall to search." },
              { icon: Lock, color: "text-danger", bg: "bg-danger/10", title: "Privacy Tags", desc: "Wrap sensitive content in <private> tags to exclude from memory. Stripped before any observation is saved." },
              { icon: BarChart3, color: "text-info", bg: "bg-info/10", title: "Concept Tagging", desc: "Observations are tagged with concepts: how-it-works, why-it-exists, what-changed, problem-solution, gotcha, pattern, trade-off. Filter on /memory page." },
              { icon: Lightbulb, color: "text-warning", bg: "bg-warning/10", title: "Instincts", desc: "Learned behavioral patterns with confidence scores (0.1-0.9). Domain-tagged (code-style, testing, git, etc). High-confidence instincts (70%+) guide Claude's behavior." },
              { icon: Sparkles, color: "text-success", bg: "bg-success/10", title: "AI Transcript Summaries", desc: "Stop hook can send full session transcript for AI-powered summary extraction. Richer summaries with what was requested, investigated, learned, and completed." },
            ].map((item) => (
              <Card key={item.title} className="glass-card hover:bg-muted/50 transition-colors hover-lift">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 rounded-md ${item.bg} p-2`}>
                      <item.icon className={`h-4 w-4 ${item.color}`} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ---- Best Practices ---- */}
        <TabsContent value={5} className="mt-4">
          <div className="space-y-8">
            {/* Category: Getting Started */}
            <BPSection title="Getting Started" icon={Zap}>
              <BPCard cmd="/project-init" tip="Run once per project. Generates architecture index that saves tokens in every future session." example={`You: "I need to add a payment feature"
Claude: "No architecture index. Setting up first."
→ Creates file-map.md, function-map.md, db-structure.md
→ Claude can now locate any file/function instantly`} />
              <BPCard cmd="/clear" tip="Use between unrelated tasks. Prevents context pollution." example={`You: "Fix the login bug" → Claude fixes it
You: /clear
You: "Add dark mode to settings"
→ Clean context, no leftover code confusing the task`} />
              <BPCard cmd="/folder-docs" tip="Each module gets its own CLAUDE.md in monorepos. Run once, refresh periodically." example={`You: /folder-docs
→ Generates CLAUDE.md for 8 directories:
  src/auth/ — Purpose, key files, patterns, gotchas
  src/api/ — Endpoints, conventions, activity timeline
  src/lib/ — Utilities, dependencies, recent changes`} />
            </BPSection>

            {/* Category: Planning & Execution */}
            <BPSection title="Planning & Execution" icon={Layers}>
              <BPCard cmd="/autoplan" tip="Mechanical decisions auto-resolved. Only taste decisions reach you. Saves 10+ min of back-and-forth." example={`You: /autoplan "Add notifications with WebSocket"
→ Auto-Resolved: use existing ws lib, JWT auth
→ Close Call: chose SSE over WS (simpler)
→ Needs Input: Toast position? Sound on notify?
You: "top-right, no sound" → Plan locked, begins`} />
              <BPCard cmd="/story" tip="Breaks features into atomic stories with acceptance criteria. Each story = one session." example={`You: /story "User profile with avatar + settings"
→ #1 DB: profile columns (simple)
  #2 API: profile CRUD (moderate)
  #3 UI: profile edit page (moderate)
  #4 UI: avatar upload + crop (complex)
Each with testable acceptance criteria`} />
              <BPCard cmd="/sprint" tip="Parallelize stories across Claude sessions. File locks prevent conflicts." example={`Terminal 1: claims Story #1 → locks db.ts
Terminal 2: claims Story #3 → locks components/
Terminal 3: claims Story #4 → locks upload.tsx
→ All three work simultaneously, zero conflicts`} />
              <BPCard cmd="Tasks" tip="Track work across projects. Add tasks for later, pick from the board." example={`"Add a task for API refactor in realestate"
→ task_create(project: "realestate", ...)
"What's pending?" → task_list() → by priority
"Start #15" → task_update(15, "in_progress")
"Done" → task_update(15, "done")`} />
            </BPSection>

            {/* Category: Code Quality */}
            <BPSection title="Code Quality" icon={Shield}>
              <BPCard cmd="/pre-pr" tip="Run before every PR. Catches tests, lint, security, performance issues." example={`You: /pre-pr
→ Tests: 2 failing → fixes them
→ Lint: 3 warnings → fixes them
→ Security: no issues
→ Perf: N+1 query in getUserOrders → fixed
→ Safe to open PR`} />
              <BPCard cmd="/two-stage-review" tip="Stage 1: right thing? Stage 2: built well? Blocks on spec drift." example={`→ Stage 1: DRIFT — email verification missing
→ BLOCKED: fix before quality review
After fix:
→ Stage 1: PASS
→ Stage 2: SQL injection, missing rate limit`} />
              <BPCard cmd="/fix-bug" tip="Test-first methodology. Write the failing test, then fix the code." example={`You: /fix-bug "Users logged out randomly"
→ Understand: reads auth middleware
→ Locate: session expiry 5min not 24h
→ Test FIRST: reproduces premature logout
→ Fix: updates config → all tests pass`} />
              <BPCard cmd="/codex" tip="Cross-model review for critical code. Catches single-model blind spots." example={`You: /codex (payment code)
→ Agreed: input validation missing
→ Claude only: race condition
→ External only: floating point currency
→ External model caught something Claude missed`} />
            </BPSection>

            {/* Category: Safety & Security */}
            <BPSection title="Safety & Security" icon={Lock}>
              <BPCard cmd="/careful" tip="Globally active. Blocks rm -rf, DROP TABLE, force-push. Bypass with ! prefix." example={`Claude: rm -rf node_modules/
→ BLOCKED: destructive command
You: ! rm -rf node_modules/
→ Runs directly, bypassing Claude`} />
              <BPCard cmd="/shield" tip="Scan config for injection attacks, secrets, permission issues. Run after setup changes." example={`You: /shield
→ CRITICAL: CLAUDE.md has "ignore instructions"
→ WARNING: hook sends data to external URL
→ WARNING: bash allow too broad: "curl *"
→ Overall: NEEDS ATTENTION`} />
              <BPCard cmd="/freeze" tip="Lock file edits to one directory during debugging. Prevents accidental changes." example={`You: /freeze to src/payments/
→ Scope locked. Claude reads anywhere,
  but can only EDIT in src/payments/
You: /unfreeze → scope released`} />
            </BPSection>

            {/* Category: Memory & Context */}
            <BPSection title="Memory & Context" icon={Brain}>
              <BPCard cmd="/recall" tip="Search with concept filters: gotchas, trade-offs, patterns — not just keywords." example={`/recall concept:gotcha project:realestate
→ 4 gotchas: WAL mode, NextAuth callback,
  Tailwind v4 oklch, image upload 5MB limit

/recall concept:trade-off
→ SSR over SSG, SQLite over Postgres,
  inline styles for email`} />
              <BPCard cmd="Injection Config" tip="Per-project memory settings. High-context: 100 obs. Low-context: 20. Set in Project > Settings." example={`Complex project: limit=100, concepts=[gotcha,pattern]
Simple CRUD: limit=20, types=[decision,bugfix]
Cost-conscious: limit=30, model=Haiku, show_cost=true
→ Configure at Project > Settings > Memory Injection`} />
              <BPCard cmd="/endless" tip="Save state at ~50 tool calls. Get a resume prompt. Don't wait for context to crash." example={`You: /endless
→ Status: HOT (62 tool calls, 8 active files)
→ State saved. Resume prompt:
  "Resume: notification system. Done: DB, API.
   Next: React bell component. Using SSE."
→ /clear → paste prompt → continues seamlessly`} />
              <BPCard cmd="Instincts" tip="Add patterns Claude keeps getting wrong. Reinforce to 70%+ for auto-application." example={`Add: "Always use const, let only for reassignment"
Domain: code-style, Start: 0.5
Reinforce 3x → 0.8 → auto-applies

Good instincts: conventional commits (git),
test after changes (testing), check index first (workflow)`} />
            </BPSection>

            {/* Category: Monitoring */}
            <BPSection title="Monitoring & Design" icon={BarChart3}>
              <BPCard cmd="/retro" tip="Weekly trends. What shipped, where time went, concept/instinct breakdown." example={`→ 12 sessions, 847 observations, 8 tasks done
→ 45% features, 30% fixes, 15% refactor
→ 6-day streak. Top concepts: what-changed, pattern
→ 3 pending tasks in realestate`} />
              <BPCard cmd="/canary" tip="Post-deploy monitoring. Catches issues before users report them." example={`You: /canary https://myapp.com
→ Console: 0 errors. Assets: all loaded.
→ API health: 200 in 45ms
→ Status: HEALTHY`} />
              <BPCard cmd="/dep-check" tip="Audit deps before releases. Finds CVEs, outdated packages, unused deps." example={`→ 2 critical CVEs: lodash, axios
→ 3 outdated, 5 unused
→ Fixes vulns, removes unused → safe to release`} />
              <BPCard cmd="Design Flow" tip="Create → critique → fix → polish → audit. Each refines a different aspect." example={`/frontend-design → bold, distinctive design
/critique → hierarchy weak, mobile breaks
Fix → Claude fixes specific issues
/polish → spacing, alignment, typography
/audit → accessibility 3.8:1→4.5:1, image 2.4MB→180KB`} />
            </BPSection>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
