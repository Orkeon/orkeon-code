// The briefs runExplorer refuses, and the rules of the explorer's system message with the marker that pins each one
// (docs/turn.md, "The explorer").
import { EXPLORER_SYSTEM } from "../../../../src/crews/main-loop/application/prompts.ts";
import type { ActRoute, Routed } from "../../../../src/shared/application/agents/route-agent.ts";
import type { ActRequest } from "../../../../src/shared/application/ports.ts";
import { EXPLORE_KEY_PREFIX } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { MAX_BRIEF_CHARS } from "../../../../src/shared/domain/agents/charter.ts";
import type { CODE_INTEL_ROUTING_TEXT } from "../../../../src/shared/domain/prompts.ts";

export interface RefusedBriefCase {
  name: string;
  input: unknown;
  error: RegExp;
}

export const REFUSED_BRIEFS: readonly RefusedBriefCase[] = [
  { name: "an empty brief", input: "   ", error: /explorer: the brief is empty/ },
  { name: "an input that is not text", input: { brief: "b" }, error: /explorer: the brief is empty/ },
  {
    name: "a brief over MAX_BRIEF_CHARS",
    input: "x".repeat(MAX_BRIEF_CHARS + 1),
    error: new RegExp(`over ${MAX_BRIEF_CHARS}; send a shorter one`),
  },
];

export const EXPLORER_RULE_MARKERS: Record<string, string> = {
  "the brief alone: nothing else comes with it": "no conversation, no project instructions, no earlier turn",
  "nothing assumed past the brief": "Do not assume what the brief leaves out",
  "changes nothing": "never present a change as made",
  "a question about code goes to the code index first": "A question about code goes to the code index first",
  "the index first at the paths the brief names too": "goes to the code index first, at the paths the brief names too",
  "the index rule names the questions": "a symbol, its callers, what a change to it breaks",
  "how packages depend on each other goes to the index": "how packages depend on each other",
  "the index tools answer them, not grep": "are answered by the index tools below, not by `grep`",
  "grep on code once the index came back empty": "`grep` is for code once the index came back empty on it",
  "a range is read once the place is found": "then `file_read` reads a range of what was found",
  "the question-to-tool lines follow": "Ask the index before reading, by question:",
  "a truncated result is a sample": "A result marked `truncated` is a sample",
  "starts at the paths the brief names": "When the brief names the paths, start there, not with `codebase_map`",
  "the code index holds code only": "The code index holds code only",
  "other files go to grep": "configuration, data, API specs and other files are searched with `grep`",
  "a glob narrows the grep": "(a `glob` narrows)",
  "an empty index answer there proves nothing": "an empty index answer there proves nothing",
  "independent reads go out together": "go out together, in one message",
  "a cut result is not the whole": "a name missing from it is not absent",
  "narrows before saying something does not exist": "before you say something does not exist",
  "stops once answered": "Stop reading once the brief is answered",
  "reports before its last iteration": "past the last one nothing you found comes back, so report what you hold before",
  "a short report": "a few hundred words",
  "the answer first": "the answer to the brief first",
  "cites paths relative to the mount": "it rests on, relative to /workspace (`src/app.ts:42`)",
  "every finding cites its path:line": "every finding citing the `path:line` it rests on",
  "what the brief excludes is not established again": "already known or ruled out, do not establish again",
  "the report takes the shape the brief asks": "when it says how to report, report in that shape",
  "what is not established is said, never guessed": "said as such, never guessed",
  "no file dump": "no file content beyond the few lines a fact needs",
  "the brief's language": "Write in the language of the brief",
};

/** Where the routing sits in the explorer's prompt: after the framing rules and the index-first rule, then the rule
 *  on what the index does not hold, then the other rules and the report. */
export const EXPLORER_PROMPT_ORDER: readonly { readonly first: string; readonly then: string }[] = [
  { first: "When the brief names the paths", then: "A question about code goes to the code index first" },
  { first: "A question about code goes to the code index first", then: "Ask the index before reading, by question:" },
  { first: "A result marked `truncated` is a sample", then: "The code index holds code only" },
  { first: "The code index holds code only", then: "go out together, in one message" },
  { first: "Ask the index before reading, by question:", then: "Your final answer is the report" },
];

/** The wording that offered the code index and `grep` as equals: the explorer's prompt no longer holds it. */
export const INDEX_AND_GREP_AS_EQUALS = "the code index (by the questions below) and `grep` find the place";

/** The question-to-tool lines of the analysis tools the explorer's charter offers: its prompt holds each. */
export const OFFERED_ROUTING: readonly (keyof typeof CODE_INTEL_ROUTING_TEXT)[] = [
  "codebase_map", "codebase_search", "symbol_detail", "impact_analysis", "dependency_graph", "structural_search", "grep",
];

/** The lines of the analysis tools it is not offered: its prompt names none of them. */
export const UNOFFERED_ROUTING: readonly (keyof typeof CODE_INTEL_ROUTING_TEXT)[] = [
  "package_summary", "sub_graph", "edge_list", "flow_trace", "affected_tests", "count_pattern",
];

/** What the runtime resolves an act stopped at its cap with: its notice, never the model's words. */
export const ITERATIONS_NOTICE = "(max tool-call iterations reached without a final answer)";

/** The refusal of an explorer stopped at its 30 iterations: what happened, then what to send instead. */
export const OUT_OF_ITERATIONS = /used its 30 tool-call turns without a report.*send a narrower brief/;

/** A route that moves nothing. */
export const NOT_ROUTED: Routed = { profile: null, effort: null };

/** The request of an act no route moved. */
export const PLAIN_REQUEST = { system: EXPLORER_SYSTEM, permissionMode: "plan", maxIterations: 30 };

/** What the explorer's act carries, by what its route answers. */
export const ROUTED_ACTS: readonly { readonly name: string; readonly route: ActRoute; readonly moved: Partial<ActRequest> }[] = [
  { name: "runs its act on the profile and at the level its route answers", route: async () => ({ profile: "small", effort: "low" }), moved: { profile: "small", effort: "low" } },
  { name: "runs its act at the level its route answers, on its own profile", route: async () => ({ profile: null, effort: "medium" }), moved: { effort: "medium" } },
  { name: "runs its act on its own profile and level when its route moves nothing", route: async () => NOT_ROUTED, moved: {} },
  { name: "runs its act on its own profile and level when its route throws", route: async () => { throw new Error("no decision model"); }, moved: {} },
];

/** The key check of a crew that issued exactly `keys`. */
export const issuing = (...keys: string[]) => (key: string): boolean => keys.includes(key);

/** The key the turn issued to the explorer of the cases. */
export const KEY = `${EXPLORE_KEY_PREFIX}:1`;
