import {
  fetchClaudeMd,
  fetchSettings,
  fetchMemory,
  saveClaudeMdAction,
  saveSettingsAction,
} from "@/lib/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EditorPanel } from "@/components/editor-panel";
import { MemoryManager } from "@/components/memory-manager";
import { FileCode, Settings as SettingsIcon, Brain } from "lucide-react";

export default async function SettingsPage() {
  const [globalClaudeMd, globalSettings, globalMemory] = await Promise.all([
    fetchClaudeMd(),
    fetchSettings(),
    fetchMemory(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-display">Global Settings</h1>

      <Tabs defaultValue="claude-md">
        <TabsList>
          <TabsTrigger value="claude-md" className="gap-1.5">
            <FileCode className="h-3.5 w-3.5" />
            Global CLAUDE.md
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-1.5">
            <SettingsIcon className="h-3.5 w-3.5" />
            Global Settings
          </TabsTrigger>
          <TabsTrigger value="memory" className="gap-1.5">
            <Brain className="h-3.5 w-3.5" />
            Global Memory ({globalMemory.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="claude-md" className="mt-4">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <EditorPanel
                title="~/.claude/CLAUDE.md"
                content={globalClaudeMd}
                onSave={async (content) => {
                  "use server";
                  await saveClaudeMdAction(content);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <EditorPanel
                title="~/.claude/settings.json"
                content={globalSettings.settings || ""}
                isMarkdown={false}
                onSave={async (content) => {
                  "use server";
                  await saveSettingsAction(content, "settings");
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="memory" className="mt-4">
          <Card className="glass-card">
            <CardContent className="pt-6">
              <MemoryManager memories={globalMemory} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
