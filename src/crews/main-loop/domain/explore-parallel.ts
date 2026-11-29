// explore_parallel (docs/turn.md, "The explorer"): several independent briefs, one explorer each, run together. Pure:
// the briefs read from the tool's input, the share the turn's spawns leave room for, the input one explorer is handed
// and the joined result, one header per brief whatever became of the others.

import type { ChildSettled } from "../../../shared/domain/agents/instances.ts";
import { formatRule, matchesRule } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { EXPLORER_CHARTER } from "./explorer-charter.ts";
import { MAIN_LOOP_BUDGET } from "./turn-budget.ts";
import {
  EXPLORE_PARALLEL_NO_BRIEFS, NO_SPAWN_LEFT, briefWithPaths, exploreBriefDenied, exploreParallelBriefTooLong,
  exploreParallelEmptyBrief, exploreParallelNotABrief, exploreReportHeader,
} from "./prompts.ts";

/** The most explorers the crew runs at once (`crew.concurrency`): the runtime queues the others. */
export const EXPLORER_CONCURRENCY = 4;

/** What one iteration of an explorer is given, a model call and its reads, to size the wait's ceiling. */
export const EXPLORER_ITERATION_MS = 20_000;

/** The longest one explore_parallel call waits: the waves the crew's concurrency makes of the turn's spawns, each an
 *  explorer at its iteration cap (2 × 30 × 20 s, 20 minutes, inside the turn's 30). Past it the explorers still out
 *  are stopped and reported failed. */
export const EXPLORE_PARALLEL_CEILING_MS =
  Math.ceil(MAIN_LOOP_BUDGET.spawnedAgents / EXPLORER_CONCURRENCY) * EXPLORER_CHARTER.maxIterations * EXPLORER_ITERATION_MS;

/** The prefix of the crew-memory keys the explorers of explore_parallel leave their outcome under. */
export const EXPLORE_KEY_PREFIX = "main-loop:explore";

/** One brief of a call: the question, a short label for its header, the paths it starts from. */
export interface Brief {
  brief: string;
  label?: string;
  paths?: string[];
}

export type ParsedBriefs = { ok: true; briefs: Brief[] } | { ok: false; refused: string };

const texts = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const kept = value.filter((p): p is string => typeof p === "string" && p.trim() !== "").map((p) => p.trim());
  return kept.length > 0 ? kept : undefined;
};

/** The briefs of the tool's input (`{ briefs: [...] }`, each a text or `{ brief, label?, paths? }`), or the refusal
 *  of the first that is not one, empty, or longer than `maxChars` once its paths are added. */
export function parseBriefs(input: unknown, maxChars: number): ParsedBriefs {
  const raw = input !== null && typeof input === "object" && !Array.isArray(input) ? (input as { briefs?: unknown }).briefs : input;
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, refused: EXPLORE_PARALLEL_NO_BRIEFS };
  const briefs: Brief[] = [];
  for (const [i, item] of raw.entries()) {
    const n = i + 1;
    const fields = typeof item === "string" ? { brief: item } : item;
    if (fields === null || typeof fields !== "object" || typeof (fields as { brief?: unknown }).brief !== "string") {
      return { ok: false, refused: exploreParallelNotABrief(n) };
    }
    const f = fields as { brief: string; label?: unknown; paths?: unknown };
    const brief: Brief = { brief: f.brief.trim() };
    if (brief.brief === "") return { ok: false, refused: exploreParallelEmptyBrief(n) };
    if (typeof f.label === "string" && f.label.trim() !== "") brief.label = f.label.trim();
    const paths = texts(f.paths);
    if (paths !== undefined) brief.paths = paths;
    const length = briefText(brief).length;
    if (length > maxChars) return { ok: false, refused: exploreParallelBriefTooLong(n, length, maxChars) };
    briefs.push(brief);
  }
  return { ok: true, briefs };
}

/** What the explorer of `brief` is asked: its question, then the paths it starts from. */
export function briefText(brief: Brief): string {
  return brief.paths === undefined ? brief.brief : briefWithPaths(brief.brief, brief.paths);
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

/** The briefs of a call in its order: a brief a deny rule on spawn_agent covers is refused as that spawn would be,
 *  and takes no spawn; the others run while the `remaining` spawns of the turn last, those past them refused. */
export function planFanOut(briefs: readonly Brief[], remaining: number, rules: readonly PermissionRule[]): PlannedBrief[] {
  let room = Math.max(0, Math.floor(remaining));
  return briefs.map((brief) => {
    const rule = denyingRule(rules, brief);
    if (rule !== undefined) return { brief, refusal: exploreBriefDenied(formatRule(rule)) };
    if (room === 0) return { brief, refusal: NO_SPAWN_LEFT };
    room -= 1;
    return { brief };
  });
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

/** The tool's result: one part per brief, in the call's order, each under its header; a failed or refused brief says
 *  why and never hides the reports beside it. */
export function joinReports(entries: ReadonlyArray<{ brief: Brief; settled: ChildSettled }>): string {
  return entries
    .map(({ brief, settled }, i) => `${exploreReportHeader(i + 1, brief.label, settled.status)}\n` +
      (settled.status === "ok" ? settled.reply : settled.error))
    .join("\n\n");
}
