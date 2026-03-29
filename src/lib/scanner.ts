import fs from "fs";
import path from "path";

const PROJECTS_DIR = path.join(process.env.HOME || "", "Projects");
const GLOBAL_CLAUDE_DIR = path.join(process.env.HOME || "", ".claude");

export type ProjectInfo = {
  slug: string;
  name: string;
  path: string;
  type: string;
  hasGit: boolean;
  hasClaude: boolean;
  hasArchitecture: boolean;
  hasMemory: boolean;
  hasSettings: boolean;
  hasClaudeMd: boolean;
};

export function getProjectsDir(): string {
  return PROJECTS_DIR;
}

export function getGlobalClaudeDir(): string {
  return GLOBAL_CLAUDE_DIR;
}

export function scanProjects(): ProjectInfo[] {
  const entries = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
  const projects: ProjectInfo[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    // claude-hub is a valid project — don't skip it
    if (entry.name.startsWith(".")) continue;

    const projectPath = path.join(PROJECTS_DIR, entry.name);
    const claudeDir = path.join(projectPath, ".claude");
    const hasClaude = fs.existsSync(claudeDir);

    projects.push({
      slug: entry.name,
      name: entry.name,
      path: projectPath,
      type: detectProjectType(projectPath),
      hasGit: detectGit(projectPath),
      hasClaude,
      hasArchitecture: hasClaude && fs.existsSync(path.join(claudeDir, "architecture")),
      hasMemory: hasMemoryFiles(projectPath),
      hasSettings: hasClaude && (
        fs.existsSync(path.join(claudeDir, "settings.json")) ||
        fs.existsSync(path.join(claudeDir, "settings.local.json"))
      ),
      hasClaudeMd: fs.existsSync(path.join(projectPath, "CLAUDE.md")),
    });
  }

  return projects.sort((a, b) => a.name.localeCompare(b.name));
}

function detectGit(projectPath: string): boolean {
  if (fs.existsSync(path.join(projectPath, ".git"))) return true;
  // Monorepo: check one level deep for sub-projects with their own .git
  try {
    const entries = fs.readdirSync(projectPath, { withFileTypes: true });
    return entries.some(
      (e) => e.isDirectory() && !e.name.startsWith(".") && fs.existsSync(path.join(projectPath, e.name, ".git"))
    );
  } catch {
    return false;
  }
}

function detectProjectType(projectPath: string): string {
  if (fs.existsSync(path.join(projectPath, "package.json"))) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(projectPath, "package.json"), "utf-8"));
      if (pkg.dependencies?.next || pkg.devDependencies?.next) return "Next.js";
      if (pkg.dependencies?.react || pkg.devDependencies?.react) return "React";
      if (pkg.dependencies?.vue) return "Vue";
      return "Node.js";
    } catch {
      return "Node.js";
    }
  }
  if (fs.existsSync(path.join(projectPath, "composer.json"))) return "PHP";
  if (fs.existsSync(path.join(projectPath, "requirements.txt")) || fs.existsSync(path.join(projectPath, "pyproject.toml"))) return "Python";
  if (fs.existsSync(path.join(projectPath, "go.mod"))) return "Go";
  if (fs.existsSync(path.join(projectPath, "Cargo.toml"))) return "Rust";

  // Monorepo: detect sub-project types one level deep
  try {
    const entries = fs.readdirSync(projectPath, { withFileTypes: true });
    const subTypes: string[] = [];
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      const subType = detectSubProjectType(path.join(projectPath, e.name));
      if (subType) subTypes.push(`${e.name} (${subType})`);
    }
    if (subTypes.length > 0) return subTypes.join(", ");
  } catch {}

  return "Unknown";
}

function detectSubProjectType(subPath: string): string | null {
  if (fs.existsSync(path.join(subPath, "package.json"))) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(subPath, "package.json"), "utf-8"));
      if (pkg.dependencies?.next || pkg.devDependencies?.next) return "Next.js";
      if (pkg.dependencies?.react || pkg.devDependencies?.react) return "React";
      if (pkg.dependencies?.vue) return "Vue";
      return "Node.js";
    } catch {
      return "Node.js";
    }
  }
  if (fs.existsSync(path.join(subPath, "composer.json"))) return "PHP";
  if (fs.existsSync(path.join(subPath, "requirements.txt")) || fs.existsSync(path.join(subPath, "pyproject.toml"))) return "Python";
  if (fs.existsSync(path.join(subPath, "go.mod"))) return "Go";
  if (fs.existsSync(path.join(subPath, "Cargo.toml"))) return "Rust";
  return null;
}

function hasMemoryFiles(projectPath: string): boolean {
  const memoryDir = path.join(
    process.env.HOME || "",
    ".claude",
    "projects",
    `-Users-${path.basename(process.env.HOME || "")}-Projects-${path.basename(projectPath)}`,
    "memory"
  );
  return fs.existsSync(memoryDir);
}

export type ArchitectureFile = {
  name: string;
  relativePath: string;
  content: string;
  isFeature: boolean;
};

export function getArchitectureFiles(slug: string): ArchitectureFile[] {
  const archDir = path.join(PROJECTS_DIR, slug, ".claude", "architecture");
  if (!fs.existsSync(archDir)) return [];

  const files: ArchitectureFile[] = [];

  // Root-level .md files
  for (const f of fs.readdirSync(archDir)) {
    if (f.endsWith(".md")) {
      files.push({
        name: f.replace(".md", ""),
        relativePath: f,
        content: fs.readFileSync(path.join(archDir, f), "utf-8"),
        isFeature: false,
      });
    }
  }

  // Features subdirectory (recursive one level)
  const featuresDir = path.join(archDir, "features");
  if (fs.existsSync(featuresDir)) {
    for (const category of fs.readdirSync(featuresDir, { withFileTypes: true })) {
      if (category.isDirectory()) {
        const catDir = path.join(featuresDir, category.name);
        for (const f of fs.readdirSync(catDir).filter((f) => f.endsWith(".md"))) {
          files.push({
            name: `${category.name}/${f.replace(".md", "")}`,
            relativePath: `features/${category.name}/${f}`,
            content: fs.readFileSync(path.join(catDir, f), "utf-8"),
            isFeature: true,
          });
        }
      } else if (category.name.endsWith(".md")) {
        files.push({
          name: category.name.replace(".md", ""),
          relativePath: `features/${category.name}`,
          content: fs.readFileSync(path.join(featuresDir, category.name), "utf-8"),
          isFeature: true,
        });
      }
    }
  }

  return files;
}

export function getProjectClaudeMd(slug: string): string {
  const filePath = path.join(PROJECTS_DIR, slug, "CLAUDE.md");
  if (fs.existsSync(filePath)) return fs.readFileSync(filePath, "utf-8");
  return "";
}

export function saveProjectClaudeMd(slug: string, content: string): void {
  const filePath = path.join(PROJECTS_DIR, slug, "CLAUDE.md");
  fs.writeFileSync(filePath, content, "utf-8");
}

export function getProjectSettings(slug: string): { settings: string; localSettings: string } {
  const claudeDir = path.join(PROJECTS_DIR, slug, ".claude");
  let settings = "";
  let localSettings = "";

  const settingsPath = path.join(claudeDir, "settings.json");
  const localPath = path.join(claudeDir, "settings.local.json");

  if (fs.existsSync(settingsPath)) settings = fs.readFileSync(settingsPath, "utf-8");
  if (fs.existsSync(localPath)) localSettings = fs.readFileSync(localPath, "utf-8");

  return { settings, localSettings };
}

export function saveProjectSettings(slug: string, type: "settings" | "local", content: string): void {
  const claudeDir = path.join(PROJECTS_DIR, slug, ".claude");
  if (!fs.existsSync(claudeDir)) fs.mkdirSync(claudeDir, { recursive: true });
  const filename = type === "settings" ? "settings.json" : "settings.local.json";
  fs.writeFileSync(path.join(claudeDir, filename), content, "utf-8");
}

export function getGlobalClaudeMd(): string {
  const filePath = path.join(GLOBAL_CLAUDE_DIR, "CLAUDE.md");
  if (fs.existsSync(filePath)) return fs.readFileSync(filePath, "utf-8");
  return "";
}

export function saveGlobalClaudeMd(content: string): void {
  const filePath = path.join(GLOBAL_CLAUDE_DIR, "CLAUDE.md");
  fs.writeFileSync(filePath, content, "utf-8");
}

export function getGlobalSettings(): { settings: string } {
  const filePath = path.join(GLOBAL_CLAUDE_DIR, "settings.json");
  if (fs.existsSync(filePath)) return { settings: fs.readFileSync(filePath, "utf-8") };
  return { settings: "" };
}

export function saveGlobalSettings(content: string): void {
  const filePath = path.join(GLOBAL_CLAUDE_DIR, "settings.json");
  fs.writeFileSync(filePath, content, "utf-8");
}

export type MemoryFile = {
  filename: string;
  name: string;
  description: string;
  type: string;
  content: string;
};

export function getMemoryFiles(projectSlug?: string): MemoryFile[] {
  let memoryDir: string;
  if (projectSlug) {
    const username = path.basename(process.env.HOME || "");
    memoryDir = path.join(
      GLOBAL_CLAUDE_DIR,
      "projects",
      `-Users-${username}-Projects-${projectSlug}`,
      "memory"
    );
  } else {
    memoryDir = path.join(GLOBAL_CLAUDE_DIR, "memory");
  }

  if (!fs.existsSync(memoryDir)) return [];

  const files = fs.readdirSync(memoryDir).filter(f => f.endsWith(".md"));
  return files.map(filename => {
    const content = fs.readFileSync(path.join(memoryDir, filename), "utf-8");
    const frontmatter = parseFrontmatter(content);
    return {
      filename,
      name: frontmatter.name || filename.replace(".md", ""),
      description: frontmatter.description || (filename === "MEMORY.md" ? "Memory index file" : ""),
      type: frontmatter.type || (filename === "MEMORY.md" ? "reference" : "project"),
      content,
    };
  });
}

export function saveMemoryFile(filename: string, content: string, projectSlug?: string): void {
  let memoryDir: string;
  if (projectSlug) {
    const username = path.basename(process.env.HOME || "");
    memoryDir = path.join(
      GLOBAL_CLAUDE_DIR,
      "projects",
      `-Users-${username}-Projects-${projectSlug}`,
      "memory"
    );
  } else {
    memoryDir = path.join(GLOBAL_CLAUDE_DIR, "memory");
  }
  if (!fs.existsSync(memoryDir)) fs.mkdirSync(memoryDir, { recursive: true });
  fs.writeFileSync(path.join(memoryDir, filename), content, "utf-8");
}

export function deleteMemoryFile(filename: string, projectSlug?: string): void {
  let memoryDir: string;
  if (projectSlug) {
    const username = path.basename(process.env.HOME || "");
    memoryDir = path.join(
      GLOBAL_CLAUDE_DIR,
      "projects",
      `-Users-${username}-Projects-${projectSlug}`,
      "memory"
    );
  } else {
    memoryDir = path.join(GLOBAL_CLAUDE_DIR, "memory");
  }
  const filePath = path.join(memoryDir, filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

function parseFrontmatter(content: string): Record<string, string> {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const result: Record<string, string> = {};
  match[1].split("\n").forEach(line => {
    const [key, ...valueParts] = line.split(":");
    if (key && valueParts.length) {
      result[key.trim()] = valueParts.join(":").trim();
    }
  });
  return result;
}

export function getProjectLogs(slug: string): { date: string; content: string }[] {
  const logsDir = path.join(PROJECTS_DIR, slug, ".claude", "logs");
  if (!fs.existsSync(logsDir)) return [];

  const files = fs.readdirSync(logsDir)
    .filter(f => f.endsWith(".md"))
    .sort()
    .reverse();

  return files.map(f => ({
    date: f.replace(".md", ""),
    content: fs.readFileSync(path.join(logsDir, f), "utf-8"),
  }));
}

export function getAllLogs(): { project: string; date: string; content: string }[] {
  const projects = scanProjects();
  const allLogs: { project: string; date: string; content: string }[] = [];

  for (const project of projects) {
    const logs = getProjectLogs(project.slug);
    for (const log of logs) {
      allLogs.push({ project: project.slug, ...log });
    }
  }

  return allLogs.sort((a, b) => b.date.localeCompare(a.date));
}
