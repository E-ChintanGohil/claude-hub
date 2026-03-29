import {
  fetchClaudeMd,
  fetchSettings,
  fetchMemory,
  fetchTasks,
  fetchLogs,
  fetchArchitecture,
  saveClaudeMdAction,
  saveSettingsAction,
} from "@/lib/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { EditorPanel } from "@/components/editor-panel";
import { MemoryManager } from "@/components/memory-manager";
import { MemorySettingsPanel } from "@/components/memory-settings-panel";
import { TaskBoard } from "@/components/task-board";
import { fetchProjects } from "@/lib/actions";
import { fetchProjectMemorySettings, saveProjectMemorySettings } from "@/lib/memory-actions";
import { FileCode, Settings, Brain, CheckSquare, FileText, Network } from "lucide-react";
import { MarkdownContent } from "@/components/markdown-content";
import { Parallax, FadeIn } from "@/components/motion";

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const { tab } = await searchParams;

  const [claudeMd, settings, memories, tasks, logs, architecture, projects, memSettings] = await Promise.all([
    fetchClaudeMd(slug),
    fetchSettings(slug),
    fetchMemory(slug),
    fetchTasks({ project: slug }),
    fetchLogs(slug),
    fetchArchitecture(slug),
    fetchProjects(),
    fetchProjectMemorySettings(slug),
  ]);

  const pendingCount = tasks.filter((t) => t.status === "pending").length;
  const activeCount = tasks.filter((t) => t.status === "in_progress").length;
  const project = projects.find((p) => p.slug === slug);

  return (
    <div className="space-y-6">
      <Parallax speed={0.15}>
        <FadeIn>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-display">{project?.name || slug}</h1>
            {pendingCount > 0 && (
              <Badge variant="outline" className="text-warning border-warning/30">
                {pendingCount} pending
              </Badge>
            )}
            {activeCount > 0 && (
              <Badge variant="outline" className="text-info border-info/30">
                {activeCount} in progress
              </Badge>
            )}
          </div>
        </FadeIn>
      </Parallax>

      <Tabs defaultValue={typeof tab === "string" ? tab : "tasks"}>
        <TabsList className="w-full overflow-x-auto justify-start">
          <TabsTrigger value="tasks" className="gap-1.5">
            <CheckSquare className="h-3.5 w-3.5" />
            Tasks ({tasks.length})
          </TabsTrigger>
          <TabsTrigger value="claude-md" className="gap-1.5">
            <FileCode className="h-3.5 w-3.5" />
            CLAUDE.md
          </TabsTrigger>
          <TabsTrigger value="memory" className="gap-1.5">
            <Brain className="h-3.5 w-3.5" />
            Memory ({memories.length})
          </TabsTrigger>
          {architecture.length > 0 && (
            <TabsTrigger value="architecture" className="gap-1.5">
              <Network className="h-3.5 w-3.5" />
              Architecture ({architecture.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="settings" className="gap-1.5">
            <Settings className="h-3.5 w-3.5" />
            Settings
          </TabsTrigger>
          <TabsTrigger value="logs" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Logs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-4">
          <TaskBoard tasks={tasks} projects={projects} defaultProject={slug} />
        </TabsContent>

        <TabsContent value="claude-md" className="mt-4">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <EditorPanel
                title="CLAUDE.md"
                content={claudeMd}
                onSave={async (content) => {
                  "use server";
                  await saveClaudeMdAction(content, slug);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="memory" className="mt-4">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <MemoryManager memories={memories} projectSlug={slug} />
            </CardContent>
          </Card>
        </TabsContent>

        {architecture.length > 0 && (
          <TabsContent value="architecture" className="mt-4">
            <div className="space-y-4">
              {(() => {
                const coreFiles = architecture.filter((f) => !f.isFeature);
                const featureFiles = architecture.filter((f) => f.isFeature);
                const featureGroups: Record<string, typeof featureFiles> = {};
                for (const f of featureFiles) {
                  const group = f.name.split("/")[0];
                  (featureGroups[group] ||= []).push(f);
                }

                return (
                  <>
                    {coreFiles.map((file) => (
                      <Card key={file.relativePath} className="glass-card">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium font-mono">
                            {file.relativePath}
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <MarkdownContent content={file.content} />
                        </CardContent>
                      </Card>
                    ))}

                    {Object.keys(featureGroups).length > 0 && (
                      <>
                        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider pt-2">
                          Features
                        </h3>
                        {Object.entries(featureGroups)
                          .sort(([a], [b]) => a.localeCompare(b))
                          .map(([group, files]) => (
                            <Card key={group} className="glass-card">
                              <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium capitalize">
                                  {group}
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="space-y-4">
                                {files.map((file) => (
                                  <div key={file.relativePath}>
                                    <p className="text-xs font-mono text-muted-foreground mb-2">
                                      {file.relativePath}
                                    </p>
                                    <MarkdownContent content={file.content} />
                                  </div>
                                ))}
                              </CardContent>
                            </Card>
                          ))}
                      </>
                    )}
                  </>
                );
              })()}
            </div>
          </TabsContent>
        )}

        <TabsContent value="settings" className="mt-4">
          <div className="space-y-4">
            <MemorySettingsPanel
              project={slug}
              initial={memSettings ? {
                observation_limit: memSettings.observation_limit,
                session_range: memSettings.session_range,
                type_filters: JSON.parse(memSettings.type_filters),
                concept_filters: JSON.parse(memSettings.concept_filters),
                include_summary: memSettings.include_summary === 1,
                show_token_cost: memSettings.show_token_cost === 1,
                compression_model: memSettings.compression_model,
              } : null}
              onSave={async (s) => {
                "use server";
                await saveProjectMemorySettings(slug, s);
              }}
            />
            {settings.settings && (
              <Card className="glass-card">
                <CardContent className="pt-6">
                  <EditorPanel
                    title="settings.json"
                    content={settings.settings}
                    isMarkdown={false}
                    onSave={async (content) => {
                      "use server";
                      await saveSettingsAction(content, "settings", slug);
                    }}
                  />
                </CardContent>
              </Card>
            )}
            {settings.localSettings && (
              <Card className="glass-card">
                <CardContent className="pt-6">
                  <EditorPanel
                    title="settings.local.json"
                    content={settings.localSettings}
                    isMarkdown={false}
                    onSave={async (content) => {
                      "use server";
                      await saveSettingsAction(content, "local", slug);
                    }}
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="logs" className="mt-4">
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No work logs yet.</p>
          ) : (
            <div className="space-y-4">
              {logs.map((log) => (
                <Card key={log.date} className="glass-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{log.date}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <MarkdownContent content={log.content} />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
