// explore_parallel (docs/turn.md, "The explorer"): the briefs of one call, each run by its own explorer, all at once.
// The briefs are read; a brief a session deny rule on spawn_agent covers is refused, as that spawn would be (the
// briefs go out through the runtime's background spawn, which no session rule sees); those the turn's spawns leave
// room for run as background children of the crew, one per slot of the explorer at once (child-agent.ts
// runChildFanOut), the rest are reported as not run,
// and the reports come back joined, one header per brief, in the call's order. The spawns the turn already started
// are counted first, from the runtime's rows: its spawn_agent calls and the explorers of its earlier calls. Joined
// reports past one file_read's cut lose their least relevant sections when `compaction.prune` is on (fan-out-judge.ts).

import type { ChildRuntime, Logger } from "../../../shared/application/ports.ts";
import { runChildFanOut } from "../../../shared/application/agents/child-agent.ts";
import type { ChildSettled } from "../../../shared/domain/agents/instances.ts";
import { newestInstance } from "../../../shared/domain/agents/instances.ts";
import { treeSpawnsLeft } from "../../../shared/domain/agents/fan-out.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { MAX_BRIEF_CHARS } from "../../../shared/domain/agents/charter.ts";
import { EXPLORER_CHARTER } from "../domain/explorer-charter.ts";
import { MAIN_LOOP_BUDGET } from "../domain/turn-budget.ts";
import { prunedEntries } from "./fan-out-judge.ts";
import type { FanOutJudge } from "./fan-out-judge.ts";
import {
  EXPLORE_KEY_PREFIX, EXPLORE_PARALLEL_CEILING_MS, EXPLORER_SLOTS, briefText, fanOutInput, joinReports, parseBriefs, planFanOut,
} from "../domain/explore-parallel.ts";

export interface ExploreParallelDeps {
  runtime: ChildRuntime;
  clock: () => Date;
  log: Logger;
  /** The session's permission rules: a brief a deny rule on spawn_agent covers is not run. */
  rules: readonly PermissionRule[];
  /** The newest instance number when the turn began (newestInstance): the spawns started since count. */
  baseline: number;
  /** Whether the run was cancelled: a wait that fails then is thrown again, so the turn stops (runChildFanOut). */
  cancelled?: () => boolean;
  /** The decision model's judging of what comes back (ADR 0052); absent, the results are as the children gave them. */
  judge?: FanOutJudge;
}

export type ExploreParallelResult = { ok: true; report: string } | { ok: false; refused: string };

/** The spawns the turn's budget still leaves: those started since its `baseline` counted (treeSpawnsLeft). */
export function turnSpawnsLeft(deps: Pick<ExploreParallelDeps, "runtime" | "baseline">): number {
  return treeSpawnsLeft(MAIN_LOOP_BUDGET.spawnedAgents, newestInstance(deps.runtime.instances()), deps.baseline);
}

/** How one fan-out tool runs its planned entries: the agent they stand for, the prefix of their keys, the input of an
 *  entry, the wait's ceiling and the slots. */
export interface FanOutSpec<T> {
  agent: string;
  prefix: string;
  inputOf: (entry: T) => string;
  ceilingMs: number;
  slots: readonly string[];
}

/** The outcome of each entry of `plan`, in its order: a refused one as refused with why; the others run as background
 *  children of the crew, one per slot at once (runChildFanOut), each on a key the runtime issues under the prefix. */
export async function settlePlanned<T extends { refusal?: string }>(
  deps: ExploreParallelDeps, plan: readonly T[], spec: FanOutSpec<T>,
): Promise<ChildSettled[]> {
  const calls = plan.filter((p) => p.refusal === undefined).map((p) => {
    const key = deps.runtime.nextKey(spec.prefix);
    return { agent: spec.agent, key, input: fanOutInput(key, spec.inputOf(p)) };
  });
  const settled = calls.length === 0 ? [] : await runChildFanOut(deps, calls, spec.ceilingMs, spec.slots);
  let next = 0;
  return plan.map((p) => (p.refusal === undefined ? settled[next++] : { status: "refused", error: p.refusal }));
}

/** The joined reports of the briefs `input` names, or the refusal of a call whose briefs cannot be read. */
export async function exploreParallel(input: unknown, deps: ExploreParallelDeps): Promise<ExploreParallelResult> {
  const parsed = parseBriefs(input, MAX_BRIEF_CHARS);
  // The operator sees why a call started no explorer; the model reads it in the result.
  if (!parsed.ok) { deps.log.warn(parsed.refused); return parsed; }
  const plan = planFanOut(parsed.briefs, turnSpawnsLeft(deps), deps.rules);
  const settled = await settlePlanned(deps, plan, {
    agent: EXPLORER_CHARTER.name, prefix: EXPLORE_KEY_PREFIX, inputOf: (p) => briefText(p.brief),
    ceilingMs: EXPLORE_PARALLEL_CEILING_MS, slots: EXPLORER_SLOTS,
  });
  const entries = plan.map((p, i) => ({ brief: p.brief, settled: settled[i] }));
  return { ok: true, report: joinReports(await prunedEntries(entries, deps.judge, deps.log, deps.cancelled)) };
}
