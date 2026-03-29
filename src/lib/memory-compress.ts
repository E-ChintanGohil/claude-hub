import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

const CLAUDE_PATH = "/Users/chintangohil/.local/bin/claude";

const CONCEPT_TAXONOMY = [
  "how-it-works",
  "why-it-exists",
  "what-changed",
  "problem-solution",
  "gotcha",
  "pattern",
  "trade-off",
] as const;

export type ConceptTag = (typeof CONCEPT_TAXONOMY)[number];

export interface CompressedObservation {
  title: string;
  subtitle: string;
  narrative: string;
  facts: string[];
  concepts: ConceptTag[];
  type: "decision" | "bugfix" | "feature" | "refactor" | "discovery" | "change" | "investigation";
  files_read: string[];
  files_modified: string[];
}

export interface CompressedSummary {
  request: string;
  what_changed: string;
  decisions: string;
  discovered: string;
  blocked_or_incomplete: string;
  key_context: string;
  deferred_work: string;
}

export interface SessionObservationData {
  titles: string[];
  files_read: string[];
  files_modified: string[];
  concepts: string[];
  types: string[];
  observation_count: number;
}

export interface DeferredItem {
  text: string;
  source: "prompt" | "transcript";
}

/**
 * Call Claude CLI for compression. Uses the user's existing Claude Code login.
 * Falls back to haiku if primary model fails.
 */
async function callClaude(prompt: string, model?: string): Promise<string | null> {
  const models = model
    ? [model, "sonnet", "haiku"]
    : ["sonnet", "haiku"];

  for (const m of models) {
    try {
      const { stdout } = await execFileAsync(
        CLAUDE_PATH,
        ["-p", prompt, "--model", m, "--output-format", "text"],
        { timeout: 30000, maxBuffer: 1024 * 1024 }
      );
      if (stdout.trim()) return stdout.trim();
    } catch (err) {
      console.error(`[memory-compress] claude CLI (${m}) failed:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}

/**
 * Compress a raw tool observation into structured data.
 * Fire-and-forget — call this async, don't block on it.
 */
export async function compressObservation(
  toolName: string,
  toolInput: string,
  toolResponse: string,
  project: string,
  model?: string
): Promise<CompressedObservation | null> {
  try {
    const truncatedInput = toolInput.slice(0, 1500);
    const truncatedResponse = toolResponse.slice(0, 1500);

    const prompt = `Compress this tool observation into structured data. Be extremely concise.

Tool: ${toolName}
Project: ${project}
Input: ${truncatedInput}
Response: ${truncatedResponse}

Return JSON only (no markdown, no code block):
{
  "title": "short descriptive title (max 80 chars)",
  "subtitle": "one line context",
  "narrative": "1-2 sentence description of what happened and why",
  "facts": ["key fact 1", "key fact 2"],
  "concepts": ["concept1", "concept2"],
  "type": "decision|bugfix|feature|refactor|discovery|change|investigation",
  "files_read": ["file paths read"],
  "files_modified": ["file paths modified"]
}

IMPORTANT: concepts MUST be from this taxonomy only: ${CONCEPT_TAXONOMY.join(", ")}
Pick 1-3 that best describe this observation.`;

    const text = await callClaude(prompt, model);
    if (!text) return null;

    const jsonStr = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(jsonStr);

    // Validate concepts against taxonomy
    const validConcepts = Array.isArray(parsed.concepts)
      ? parsed.concepts.filter((c: string) => CONCEPT_TAXONOMY.includes(c as ConceptTag))
      : [];

    return {
      title: parsed.title || toolName,
      subtitle: parsed.subtitle || "",
      narrative: parsed.narrative || "",
      facts: Array.isArray(parsed.facts) ? parsed.facts : [],
      concepts: validConcepts,
      type: parsed.type || "discovery",
      files_read: Array.isArray(parsed.files_read) ? parsed.files_read : [],
      files_modified: Array.isArray(parsed.files_modified) ? parsed.files_modified : [],
    };
  } catch (err) {
    console.error("[memory-compress] Compression failed:", err);
    return null;
  }
}

/**
 * Extract deferred work items from prompt texts.
 * Deterministic — no AI needed. Scans for TODO/later/out-of-scope patterns.
 */
export function extractDeferredWork(promptTexts: string[]): DeferredItem[] {
  const patterns = [
    /\b(?:TODO|FIXME|HACK|XXX)\b[:\s]*(.+)/gi,
    /\b(?:later|eventually|next time|out of scope|defer|postpone|skip for now)\b[:\s]*(.+)/gi,
    /\bwe should\b\s+(.+?)(?:\.|$)/gi,
    /\bremind me to\b\s+(.+?)(?:\.|$)/gi,
    /\bneed to\b\s+(.+?)(?:later|eventually|next|sometime)(?:\.|$)/gi,
  ];

  const items: DeferredItem[] = [];
  const seen = new Set<string>();

  for (const text of promptTexts) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const item = (match[1] || match[0]).trim().slice(0, 200);
        const key = item.toLowerCase();
        if (item && !seen.has(key)) {
          seen.add(key);
          items.push({ text: item, source: "prompt" });
        }
      }
    }
  }

  return items;
}

/**
 * Build a factual summary deterministically from observation data.
 * Used for all sessions — no AI needed.
 */
export function buildFactualSummary(
  obsData: SessionObservationData,
  deferred: DeferredItem[]
): Partial<CompressedSummary> {
  const result: Partial<CompressedSummary> = {};

  if (obsData.files_modified.length > 0) {
    result.what_changed = obsData.files_modified.join(", ");
  }

  if (deferred.length > 0) {
    result.deferred_work = deferred.map((d) => d.text).join("; ");
  }

  return result;
}

/**
 * Compress a session transcript into a structured summary.
 * Uses "extract, don't generate" approach with pre-structured observation data.
 * Only runs AI for sessions with 5+ observations.
 */
export async function compressTranscript(
  transcript: string,
  project: string,
  obsData?: SessionObservationData,
  deferred?: DeferredItem[],
  model?: string
): Promise<CompressedSummary | null> {
  try {
    // For lightweight sessions (<5 observations), build factual summary only
    if (obsData && obsData.observation_count < 5) {
      const factual = buildFactualSummary(obsData, deferred || []);
      return {
        request: "",
        what_changed: factual.what_changed || "",
        decisions: "",
        discovered: "",
        blocked_or_incomplete: "",
        key_context: "",
        deferred_work: factual.deferred_work || "",
      };
    }

    const truncated = transcript.slice(0, 6000);

    // Pre-structure input from observations for the prompt
    let structuredContext = "";
    if (obsData) {
      const parts: string[] = [];
      if (obsData.titles.length > 0) parts.push(`Observation titles: ${obsData.titles.join("; ")}`);
      if (obsData.files_modified.length > 0) parts.push(`Files modified: ${obsData.files_modified.join(", ")}`);
      if (obsData.files_read.length > 0) parts.push(`Files read: ${obsData.files_read.join(", ")}`);
      if (obsData.concepts.length > 0) parts.push(`Concepts: ${obsData.concepts.join(", ")}`);
      if (obsData.types.length > 0) parts.push(`Types: ${obsData.types.join(", ")}`);
      structuredContext = parts.join("\n");
    }

    let deferredContext = "";
    if (deferred && deferred.length > 0) {
      deferredContext = `\nDeferred items found in prompts:\n${deferred.map((d) => `- ${d.text}`).join("\n")}`;
    }

    const prompt = `EXTRACT a structured summary from this Claude Code session. Do NOT generate or infer — only report what is explicitly present in the transcript and observation data.

Project: ${project}
${structuredContext ? `\nPre-extracted observation data:\n${structuredContext}` : ""}
${deferredContext}

Transcript:
${truncated}

Return JSON only (no markdown, no code block):
{
  "request": "what the user explicitly asked for",
  "what_changed": "files/code/config actually modified (from observation data, not guessed)",
  "decisions": "explicit choices made and why (e.g. 'chose X over Y because Z')",
  "discovered": "things learned that were not known before this session",
  "blocked_or_incomplete": "work started but not finished, errors unresolved",
  "key_context": "context future sessions need (gotchas, constraints, dependencies)",
  "deferred_work": "items explicitly postponed or marked for later"
}

RULES:
- Extract, don't generate. If a field has no evidence in the transcript, return empty string.
- Empty is correct; guessing is wrong.
- WRONG: "Investigated the codebase structure" (vague filler)
- RIGHT: "Read db.ts and memory-compress.ts to understand summary schema" (specific)
- WRONG: "Various improvements were made" (meaningless)
- RIGHT: "Added what_changed column to mem_summaries, updated FTS5 triggers" (exact)
- For deferred_work: include items from the pre-extracted deferred list above, plus any from transcript.
- Max 2 sentences per field. Prefer lists separated by semicolons.`;

    const text = await callClaude(prompt, model);
    if (!text) {
      // Fall back to factual summary
      if (obsData) {
        const factual = buildFactualSummary(obsData, deferred || []);
        return {
          request: "",
          what_changed: factual.what_changed || "",
          decisions: "",
          discovered: "",
          blocked_or_incomplete: "",
          key_context: "",
          deferred_work: factual.deferred_work || "",
        };
      }
      return null;
    }

    const jsonStr = text.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(jsonStr);

    return {
      request: parsed.request || "",
      what_changed: parsed.what_changed || "",
      decisions: parsed.decisions || "",
      discovered: parsed.discovered || "",
      blocked_or_incomplete: parsed.blocked_or_incomplete || "",
      key_context: parsed.key_context || "",
      deferred_work: parsed.deferred_work || (deferred && deferred.length > 0 ? deferred.map((d) => d.text).join("; ") : ""),
    };
  } catch (err) {
    console.error("[memory-compress] Transcript compression failed:", err);
    return null;
  }
}
