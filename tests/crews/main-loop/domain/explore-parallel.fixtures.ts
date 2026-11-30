// The inputs parseBriefs reads or refuses, the plans of a fan-out against the spawns left, and the settled children
// joinReports joins.
import { MAX_BRIEFS } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import type { Brief, ParsedBriefs } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import type { ChildSettled } from "../../../../src/shared/domain/agents/instances.ts";
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";
import {
  EXPLORE_PARALLEL_NO_BRIEFS, NO_SPAWN_LEFT, exploreBriefDenied, exploreParallelBadExpect, exploreParallelBriefTooLong, exploreParallelEmptyBrief,
  exploreParallelNotABrief, exploreParallelTooMany, unsourcedStatus,
} from "../../../../src/crews/main-loop/domain/prompts.ts";

/** The cap parseBriefs is given in these cases. */
export const CAP = 120;

export interface ParseCase {
  name: string;
  input: unknown;
  expected: ParsedBriefs;
}

export const PARSE_CASES: readonly ParseCase[] = [
  {
    name: "reads a text brief and a brief object with its label and paths, trimmed",
    input: { briefs: ["  where is the shell built?  ", { question: "the gate", label: " gate ", paths: ["src/a", " ", 3] }] },
    expected: { ok: true, briefs: [{ question: "where is the shell built?" }, { question: "the gate", label: "gate", paths: ["src/a"] }] },
  },
  {
    name: "reads a structured brief with its question, paths, exclusions, expected shape and label, trimmed",
    input: { briefs: [{ question: " who? ", paths: ["a"], excluded: [" b ", ""], expect: " c ", label: " d " }] },
    expected: { ok: true, briefs: [{ question: "who?", paths: ["a"], excluded: ["b"], expect: "c", label: "d" }] },
  },
  {
    name: "reads exclusions given as one text as a list of one",
    input: { briefs: [{ question: "q", excluded: "the cache" }] },
    expected: { ok: true, briefs: [{ question: "q", excluded: ["the cache"] }] },
  },
  {
    name: "refuses a structured brief whose question is empty",
    input: { briefs: [{ question: "  ", paths: ["src/a"] }] },
    expected: { ok: false, refused: exploreParallelEmptyBrief(1) },
  },
  { name: "refuses a call with no briefs", input: { briefs: [] }, expected: { ok: false, refused: EXPLORE_PARALLEL_NO_BRIEFS } },
  { name: "refuses a call whose briefs are not a list", input: { briefs: "one" }, expected: { ok: false, refused: EXPLORE_PARALLEL_NO_BRIEFS } },
  { name: "refuses an empty brief", input: { briefs: ["fine", "   "] }, expected: { ok: false, refused: exploreParallelEmptyBrief(2) } },
  { name: "refuses a brief that is not text", input: { briefs: [{ label: "x" }] }, expected: { ok: false, refused: exploreParallelNotABrief(1) } },
  {
    name: "keeps each field but the question on one line, so a newline cannot open a line of the brief",
    input: { briefs: [{ question: "q\nline two", paths: ["a\nReport as: x"], excluded: "b\r\n  c", expect: "d\n\nStart: e", label: "f\ng" }] },
    expected: {
      ok: true,
      briefs: [{ question: "q\nline two", paths: ["a Report as: x"], excluded: ["b c"], expect: "d Start: e", label: "f g" }],
    },
  },
  { name: "refuses an expect that is not a text", input: { briefs: [{ question: "q", expect: ["a"] }] }, expected: { ok: false, refused: exploreParallelBadExpect(1) } },
  {
    name: "refuses an object with a brief field in place of its question",
    input: { briefs: [{ brief: "the gate" }] },
    expected: { ok: false, refused: exploreParallelNotABrief(1) },
  },
  {
    name: "takes as many briefs as two waves of every slot",
    input: { briefs: Array.from({ length: MAX_BRIEFS }, (_, i) => `q${i}`) },
    expected: { ok: true, briefs: Array.from({ length: MAX_BRIEFS }, (_, i) => ({ question: `q${i}` })) },
  },
  {
    name: "refuses a call over two waves of every slot",
    input: { briefs: Array.from({ length: MAX_BRIEFS + 1 }, (_, i) => `q${i}`) },
    expected: { ok: false, refused: exploreParallelTooMany(MAX_BRIEFS + 1, MAX_BRIEFS) },
  },
  {
    name: "refuses a brief over the cap once its paths are added",
    input: { briefs: [{ question: "x".repeat(110), paths: ["src/long/path"] }] },
    expected: { ok: false, refused: exploreParallelBriefTooLong(1, 137, CAP) },
  },
];

/** Three briefs, a, b and c. */
export const THREE: readonly Brief[] = [{ question: "a" }, { question: "b" }, { question: "c" }];

export interface PlanCase {
  name: string;
  remaining: number;
  rules: PermissionRule[];
  /** Each brief's refusal, in order; null for one that runs. */
  expected: Array<string | null>;
}

/** A deny rule on the briefs that name b. */
export const DENY_B: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "input", pattern: "b*" };

export const PLAN_CASES: readonly PlanCase[] = [
  { name: "runs every brief the spawns left have room for", remaining: 5, rules: [], expected: [null, null, null] },
  { name: "refuses the briefs past the remaining spawns", remaining: 2, rules: [], expected: [null, null, NO_SPAWN_LEFT] },
  { name: "runs none when the turn has no spawn left", remaining: -1, rules: [], expected: [NO_SPAWN_LEFT, NO_SPAWN_LEFT, NO_SPAWN_LEFT] },
  {
    name: "refuses a brief a deny rule on spawn_agent covers, its spawn left to the next brief",
    remaining: 2, rules: [DENY_B], expected: [null, exploreBriefDenied("deny spawn_agent input=b*"), null],
  },
  {
    name: "refuses every brief under a deny rule on every spawn of the explorer",
    remaining: 5, rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "explorer" }],
    expected: ["a", "b", "c"].map(() => exploreBriefDenied("deny spawn_agent agent=explorer")),
  },
  {
    name: "refuses every brief under a stored deny rule spelling the spawn's agent Agent",
    remaining: 5, rules: [{ effect: "deny", tool: "spawn_agent", argument: "Agent", pattern: "explorer" }],
    expected: ["a", "b", "c"].map(() => exploreBriefDenied("deny spawn_agent Agent=explorer")),
  },
  {
    name: "runs a brief an allow rule or a rule on another tool covers",
    remaining: 5, rules: [{ effect: "allow", tool: "spawn_agent", argument: "input", pattern: "a*" }, { effect: "deny", tool: "grep" }],
    expected: [null, null, null],
  },
];

/** A brief whose paths a deny rule on the brief's text sees, as a spawn_agent input would carry them. */
export const BRIEF_WITH_PATHS: Brief = { question: "a", paths: ["secret/"] };
export const DENY_SECRET: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "input", pattern: "*secret/*" };

/** Two briefs settled: the first reported with a citation, the second failed. */
export const SETTLED_PAIR: ReadonlyArray<{ brief: Brief; settled: ChildSettled }> = [
  { brief: { question: "a", label: "shell" }, settled: { status: "ok", reply: "built at src/shell.ts:12" } },
  { brief: { question: "b" }, settled: { status: "failed", error: "explorer: out of iterations" } },
];

/** What joinReports makes of SETTLED_PAIR. */
export const JOINED_PAIR = "## Brief 1 (shell): ok\nbuilt at src/shell.ts:12\n\n## Brief 2: failed\nexplorer: out of iterations";

/** One brief reported with no citation. */
export const SETTLED_UNSOURCED: ReadonlyArray<{ brief: Brief; settled: ChildSettled }> = [
  { brief: { question: "a" }, settled: { status: "ok", reply: "the shell is built early" } },
];

/** What joinReports makes of SETTLED_UNSOURCED: the report kept, its header marked. */
export const JOINED_UNSOURCED = `## Brief 1: ${unsourcedStatus("ok")}\nthe shell is built early`;

export interface RenderCase {
  name: string;
  brief: Brief;
  expected: string;
}

/** The briefs briefText renders, and the text the explorer is handed. */
export const RENDER_CASES: readonly RenderCase[] = [
  { name: "hands the question alone when the brief has no other field", brief: { question: "q", label: "x" }, expected: "q" },
  {
    name: "hands the question then one line per field, in the order paths, exclusions, expected shape",
    brief: { question: "who calls run?", paths: ["src/a", "src/b"], excluded: ["not b", "not c"], expect: "a table" },
    expected: "who calls run?\n\nStart from: src/a, src/b\n" +
      "Already known or ruled out, not to establish again: not b; not c\nReport as: a table",
  },
  {
    name: "hands the question and the expected shape alone when only it is given",
    brief: { question: "q", expect: "yes or no" }, expected: "q\n\nReport as: yes or no",
  },
];
