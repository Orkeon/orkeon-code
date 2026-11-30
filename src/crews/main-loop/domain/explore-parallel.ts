// explore_parallel (docs/turn.md, "The explorer"): several independent briefs, one explorer each, run together on
// the explorer's slots. Pure: the slots, the briefs read from the tool's input, the share the turn's spawns leave room for, the input one explorer is handed
// and the joined result, one header per brief whatever became of the others.

import type { ChildSettled } from "../../../shared/domain/agents/instances.ts";
import { formatRule, matchesRule } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { orchestratorRoom, slotNames } from "../../../shared/domain/agents/fan-out.ts";
import { EXPLORER_CHARTER } from "./explorer-charter.ts";
import { isUnsourced } from "./report.ts";
import {
  EXPLORE_PARALLEL_NO_BRIEFS, NO_SPAWN_LEFT, briefExcluded, briefExpect, briefStartFrom, exploreBriefDenied,
  exploreParallelBadExpect, exploreParallelBriefTooLong, exploreParallelEmptyBrief, exploreParallelNotABrief, exploreParallelTooMany, exploreReportHeader, structuredBrief,
  unsourcedStatus,
} from "./prompts.ts";

/** The most explorers one explore_parallel call runs at once, one per slot: the others wait for a slot to free. */
export const EXPLORER_CONCURRENCY = 4;

/** The crew's concurrency (`crew.concurrency`): a permit per slot, and one for the turn, whose act waits on the
 *  fan-out. A `spawn_agent` explorer beside a full fan-out takes no permit of its own: the 5 are the turn and the 4
 *  slots, so it waits for one. */
export const MAIN_LOOP_CONCURRENCY = EXPLORER_CONCURRENCY + 1;

/** The bodies of the crew that wait on a fan-out while holding a permit: the turn alone (ADR 0048). */
export const TURN_ORCHESTRATORS = 1;

/** The slots the explorers of explore_parallel run on (`explorer-1` …): the runtime runs the instances of one agent one at
 *  a time, so each slot is an agent of its own, built as the explorer `spawn_agent` reaches. */
export const EXPLORER_SLOTS: readonly string[] = slotNames(
  EXPLORER_CHARTER.name, orchestratorRoom(TURN_ORCHESTRATORS, MAIN_LOOP_CONCURRENCY, EXPLORER_CONCURRENCY),
);

/** What one iteration of an explorer is given, a model call and its reads, to size the wait's ceiling. */
export const EXPLORER_ITERATION_MS = 20_000;

/** The waves one explore_parallel call is given time for: two of the four slots, eight explorers, more than an audit's
 *  six. The turn's spawns are not the measure: they also pay for the verifiers and the writer (MAIN_LOOP_BUDGET), and
 *  three waves would reach the turn's whole wall time. */
const EXPLORE_PARALLEL_WAVES = 2;

/** The longest one explore_parallel call waits: its waves, each an explorer at its iteration cap (2 × 30 × 20 s,
 *  20 minutes, inside the turn's 30). Past it the explorers still out are stopped and reported failed. */
export const EXPLORE_PARALLEL_CEILING_MS = EXPLORE_PARALLEL_WAVES * EXPLORER_CHARTER.maxIterations * EXPLORER_ITERATION_MS;

/** The prefix of the crew-memory keys the explorers of explore_parallel leave their outcome under. */
export const EXPLORE_KEY_PREFIX = "main-loop:explore";

/** One brief of a call (ADR 0050): the question, the paths it starts from, what the turn already knows or ruled out,
 *  the shape of the report wanted, a short label for its header. */
export interface Brief {
  question: string;
  paths?: string[];
  excluded?: string[];
  expect?: string;
  label?: string;
}

export type ParsedBriefs = { ok: true; briefs: Brief[] } | { ok: false; refused: string };

/** A field on one line: its whitespace, a newline included, is one space, so it cannot open a line of the brief. */
const oneLine = (value: string): string => value.replace(/\s+/g, " ").trim();

const texts = (value: unknown): string[] | undefined => {
  const list = typeof value === "string" ? [value] : value;
  if (!Array.isArray(list)) return undefined;
  const kept = list.filter((p): p is string => typeof p === "string").map(oneLine).filter((p) => p !== "");
  return kept.length > 0 ? kept : undefined;
};

const text = (value: unknown): string | undefined => {
  const line = typeof value === "string" ? oneLine(value) : "";
  return line === "" ? undefined : line;
};

/** The fields of one item of the call: a text is the question; `question` is it in an object. Null for an item that
 *  holds no question text. */
function briefFields(item: unknown): (Record<string, unknown> & { question: string }) | null {
  if (typeof item === "string") return { question: item };
  if (item === null || typeof item !== "object" || Array.isArray(item)) return null;
  const o = item as Record<string, unknown>;
  return typeof o.question === "string" ? { ...o, question: o.question } : null;
}

/** The most briefs one explore_parallel call takes: the waves its ceiling is sized for, on every slot (2 × 4, eight). */
export const MAX_BRIEFS = EXPLORE_PARALLEL_WAVES * EXPLORER_SLOTS.length;

/** The briefs of the tool's input (`{ briefs: [...] }`, each a text or `{ question, paths?, excluded?, expect?,
 *  label? }`), or the refusal of the call: no brief, more than MAX_BRIEFS, or the first that is not one, has no
 *  question, or is longer than `maxChars` once rendered. */
export function parseBriefs(input: unknown, maxChars: number): ParsedBriefs {
  const raw = input !== null && typeof input === "object" && !Array.isArray(input) ? (input as { briefs?: unknown }).briefs : input;
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, refused: EXPLORE_PARALLEL_NO_BRIEFS };
  if (raw.length > MAX_BRIEFS) return { ok: false, refused: exploreParallelTooMany(raw.length, MAX_BRIEFS) };
  const briefs: Brief[] = [];
  for (const [i, item] of raw.entries()) {
    const n = i + 1;
    const f = briefFields(item);
    if (f === null) return { ok: false, refused: exploreParallelNotABrief(n) };
    const brief: Brief = { question: f.question.trim() };
    if (brief.question === "") return { ok: false, refused: exploreParallelEmptyBrief(n) };
    const paths = texts(f.paths);
    if (paths !== undefined) brief.paths = paths;
    const excluded = texts(f.excluded);
    if (excluded !== undefined) brief.excluded = excluded;
    if (f.expect !== undefined && f.expect !== null && typeof f.expect !== "string") {
      return { ok: false, refused: exploreParallelBadExpect(n) };
    }
    const expect = text(f.expect);
    if (expect !== undefined) brief.expect = expect;
    const label = text(f.label);
    if (label !== undefined) brief.label = label;
    const length = briefText(brief).length;
    if (length > maxChars) return { ok: false, refused: exploreParallelBriefTooLong(n, length, maxChars) };
    briefs.push(brief);
  }
  return { ok: true, briefs };
}

/** What the explorer of `brief` is asked: the question alone, or the question then one line per field it has. */
export function briefText(brief: Brief): string {
  const lines = [
    ...(brief.paths === undefined ? [] : [briefStartFrom(brief.paths)]),
    ...(brief.excluded === undefined ? [] : [briefExcluded(brief.excluded)]),
    ...(brief.expect === undefined ? [] : [briefExpect(brief.expect)]),
  ];
  return lines.length === 0 ? brief.question : structuredBrief(brief.question, lines);
}

/** A brief of the call as planned: run, or refused with why. */
export interface PlannedBrief {
  brief: Brief;
  refusal?: string;
}

/** The deny rule of `rules` that refuses `brief` as the spawn_agent of the explorer it stands for; none otherwise. */
export function denyingRule(rules: readonly PermissionRule[], brief: Brief): PermissionRule | undefined {
  const spawn = { agent: EXPLORER_CHARTER.name, input: briefText(brief) };
  return rules.find((rule) => rule.effect === "deny" && matchesRule(rule, "spawn_agent", spawn));
}

/** Items of a fan-out in their order (a brief, a group of claims): an item a deny rule on spawn_agent covers, as the
 *  spawn `spawnOf` says it stands for, is refused with `denied` of the rule and takes no spawn; the others run while
 *  the `remaining` spawns of the turn last, those past them refused. Each entry carries its item and, refused, why. */
export function planSpawns<T>(
  items: readonly T[], remaining: number, rules: readonly PermissionRule[],
  spawnOf: (item: T) => { agent: string; input: string }, denied: (rule: string) => string,
): Array<{ item: T; refusal?: string }> {
  let room = Math.max(0, Math.floor(remaining));
  return items.map((item) => {
    const spawn = spawnOf(item);
    const rule = rules.find((r) => r.effect === "deny" && matchesRule(r, "spawn_agent", spawn));
    if (rule !== undefined) return { item, refusal: denied(formatRule(rule)) };
    if (room === 0) return { item, refusal: NO_SPAWN_LEFT };
    room -= 1;
    return { item };
  });
}

/** The briefs of a call in its order, as planSpawns plans them, each a spawn of the explorer on its brief text. */
export function planFanOut(briefs: readonly Brief[], remaining: number, rules: readonly PermissionRule[]): PlannedBrief[] {
  return planSpawns(briefs, remaining, rules, (brief) => ({ agent: EXPLORER_CHARTER.name, input: briefText(brief) }), exploreBriefDenied)
    .map(({ item, refusal }) => (refusal === undefined ? { brief: item } : { brief: item, refusal }));
}

/** The input of one explorer of the fan-out: its brief, and the key of the crew's memory its report goes under. */
export function fanOutInput(key: string, brief: string): string {
  return JSON.stringify({ fanOutKey: key, brief });
}

/** The fan-out call an explorer's input carries; null for any other input (a `spawn_agent` brief). */
export function parseFanOutInput(input: unknown): { key: string; brief: string } | null {
  if (typeof input !== "string" || !input.startsWith("{")) return null;
  let v: unknown;
  try {
    v = JSON.parse(input);
  } catch {
    return null;
  }
  const o = v as { fanOutKey?: unknown; brief?: unknown } | null;
  if (o === null || typeof o !== "object" || typeof o.fanOutKey !== "string" || typeof o.brief !== "string") return null;
  return { key: o.fanOutKey, brief: o.brief };
}

/** How one settled brief's header says it ended: an ok report that cites no `path:line` is marked unsourced. */
function headerStatus(settled: ChildSettled): string {
  return settled.status === "ok" && isUnsourced(settled.reply) ? unsourcedStatus(settled.status) : settled.status;
}

/** The tool's result: one part per brief, in the call's order, each under its header; a failed or refused brief says
 *  why and never hides the reports beside it, and a report with no citation is kept, its header marked. */
export function joinReports(entries: ReadonlyArray<{ brief: Brief; settled: ChildSettled }>): string {
  return entries
    .map(({ brief, settled }, i) => `${exploreReportHeader(i + 1, brief.label, headerStatus(settled))}\n` +
      (settled.status === "ok" ? settled.reply : settled.error))
    .join("\n\n");
}
