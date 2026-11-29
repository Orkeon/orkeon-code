// The briefs runWriter refuses, a brief it acts on, and the rules of the writer's system message with the marker
// that pins each one (docs/turn.md, "The writer").
import { MAX_BRIEF_CHARS } from "../../../../src/shared/domain/agents/charter.ts";

export interface RefusedWriterBriefCase {
  name: string;
  input: unknown;
  error: RegExp;
}

export const REFUSED_WRITER_BRIEFS: readonly RefusedWriterBriefCase[] = [
  { name: "an empty brief", input: "   ", error: /writer: the brief is empty/ },
  { name: "an input that is not text", input: { brief: "b" }, error: /writer: the brief is empty/ },
  {
    name: "a brief over MAX_BRIEF_CHARS",
    input: `Target: a.md\n${"x".repeat(MAX_BRIEF_CHARS)}`,
    error: new RegExp(`over ${MAX_BRIEF_CHARS}; hand the material as paths`),
  },
  { name: "a brief that names no target", input: "Write the report at docs/r.md", error: /writer: the brief names no target; open it with one line 'Target: <path>'/ },
  { name: "a brief whose target climbs out of /workspace", input: "Target: ../notes.md\nOutline", error: /writer: the brief names no target; .* the one file under \/workspace/ },
];

export const WRITER_BRIEF = "  Target: docs/report.md\nOutline: findings, risks\nMaterial: the explorers' reports  ";

export const WRITER_TARGET = "/workspace/docs/report.md";

/** A brief whose target is spelled on the Windows host of tests/support/fixtures/host-context.ts. */
export const WINDOWS_TARGET_BRIEF = "Target: C:\\ici est\\mon repertoire\\docs\\r.md\nOutline: one";

export const WRITER_ITERATIONS_NOTICE = "Stopped after 20 tool-call iterations.";

export const WRITER_OUT_OF_ITERATIONS =
  /writer: it used its 20 tool-call turns without a summary; \/workspace\/docs\/report\.md may hold part of the document/;

export const MEMORY_DIR = ".orkeon/memory";

export const WRITER_RULE_MARKERS: Record<string, string> = {
  "the brief alone, with its target, outline and material": "the target on its `Target:` line, the outline, and the material to write from",
  "writes the target and nothing else": "Write the target and nothing else: every other write is refused",
  "writes the document in one call when it fits": "`file_write` writes it in one call when it fits, since each call may ask the user",
  "a long document goes in parts": "a long document goes in parts, the first section written, each next one appended (`append: true`)",
  "writes from the material given": "Write from the material the brief gives",
  "reads a cited file only for the passage needed": "reading a file it cites only for the passage you need",
  "invents nothing": "Invent no fact, figure, name or citation",
  "keeps the citations as given": "Keep each `path:line` of the material as given",
  "follows the outline": "Follow the outline",
  "says what the material leaves open, never fills it in": "What the material does not cover, say in the document as open, never fill in",
  "writes in the language of the brief": "Write in the language of the brief, unless it names another for the document",
  "answers a short summary, never the document": "Your final answer is a short summary, never the document",
  "the summary names the sections and the size": "the target, its sections, its size in lines",
};
