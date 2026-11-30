/// <reference path="../../../crews/.orkeon/orkeon.d.ts" />
// explore_parallel, the main loop's tool that runs several explorers at once (docs/turn.md, "The explorer"), and
// verify_claims, its tool that runs verifiers on the claims of their reports (docs/turn.md, "The verifier"). The
// runtime calls a script tool without a context, so the coder's body binds what the tool needs for its run (its
// children, its log, what the turn spent) in a slot before its act, and releases it after; the act's tool pump runs
// the handler on the engine while that body awaits its act, so the context bound there is the turn's own. The
// children are spawned while the coder's act runs, so they are that act's: the runtime cancels the background
// children an act owns when it ends (BackgroundAgents.EndAct). The fan-out still stops those out itself, at its
// ceiling or when its wait is cancelled (child-agent.ts runChildFanOut), since the act goes on after the tool returns.

import type { ToolBuilderFactory } from "./script-tools.ts";
import { scriptTool, scriptToolSlot } from "./script-tools.ts";
import type { ScriptToolSlot } from "./script-tools.ts";
import { createChildRuntime } from "./child-agents.ts";
import { orkeonClock } from "./wiring.ts";
import { exploreParallel } from "../../../crews/main-loop/application/explore-parallel.ts";
import type { ExploreParallelDeps, ExploreParallelResult } from "../../../crews/main-loop/application/explore-parallel.ts";
import type { FanOutJudge } from "../../../crews/main-loop/application/fan-out-judge.ts";
import { verifyClaims } from "../../../crews/main-loop/application/verify-claims.ts";
import { EXPLORE_PARALLEL_TOOL, VERIFY_CLAIMS_TOOL } from "../../domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../domain/agent-policy/permission.ts";
import { newestInstance } from "../../domain/agents/instances.ts";
import {
  EXPLORE_BRIEFS, EXPLORE_EXCLUDED, EXPLORE_EXPECT, EXPLORE_LABEL, EXPLORE_PARALLEL_DESCRIPTION, EXPLORE_PATHS,
  EXPLORE_QUESTION, VERIFY_CLAIMS, VERIFY_CLAIMS_DESCRIPTION, VERIFY_CLAIM_ID, VERIFY_CLAIM_REFS, VERIFY_CLAIM_TEXT,
  notSetUpForThisRun,
} from "./prompts.ts";

const SPEC = {
  name: EXPLORE_PARALLEL_TOOL,
  description: EXPLORE_PARALLEL_DESCRIPTION,
  schema: {
    type: "object",
    properties: {
      briefs: {
        type: "array",
        description: EXPLORE_BRIEFS,
        items: {
          type: "object",
          properties: {
            question: { type: "string", description: EXPLORE_QUESTION },
            paths: { type: "array", items: { type: "string" }, description: EXPLORE_PATHS },
            excluded: { type: "array", items: { type: "string" }, description: EXPLORE_EXCLUDED },
            expect: { type: "string", description: EXPLORE_EXPECT },
            label: { type: "string", description: EXPLORE_LABEL },
          },
          required: ["question"],
        },
      },
    },
    required: ["briefs"],
  } as JsonSchema,
};

const VERIFY_SPEC = {
  name: VERIFY_CLAIMS_TOOL,
  description: VERIFY_CLAIMS_DESCRIPTION,
  schema: {
    type: "object",
    properties: {
      claims: {
        type: "array",
        description: VERIFY_CLAIMS,
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: VERIFY_CLAIM_ID },
            claim: { type: "string", description: VERIFY_CLAIM_TEXT },
            refs: { type: "array", items: { type: "string" }, description: VERIFY_CLAIM_REFS },
          },
          required: ["claim", "refs"],
        },
      },
    },
    required: ["claims"],
  } as JsonSchema,
};

/** The slot the coder's body binds for its run: explore_parallel and verify_claims read the same. */
export const exploreParallelSlot = (): ScriptToolSlot<ExploreParallelDeps> => scriptToolSlot<ExploreParallelDeps>();

/** The fan-out tool of `spec` when `names` (the script tools the turn offers) holds it, running `run` over the deps the
 *  coder's body bound in `slot`; none otherwise. */
function fanOutTools(
  builder: ToolBuilderFactory, slot: ScriptToolSlot<ExploreParallelDeps>, names: readonly string[],
  spec: typeof SPEC, run: (input: unknown, deps: ExploreParallelDeps) => Promise<ExploreParallelResult>,
): Array<Tool<unknown, unknown>> {
  if (!names.includes(spec.name)) return [];
  return [scriptTool(builder, spec, async (input) => {
    const deps = slot.get();
    if (deps === undefined) return { ok: false, refused: notSetUpForThisRun(spec.name) };
    const result = await run(input, deps);
    return result.ok ? result.report : { ok: false, refused: result.refused };
  })];
}

/** explore_parallel when `names` (the script tools the turn offers) holds it; none otherwise. */
export function exploreParallelTools(
  builder: ToolBuilderFactory, slot: ScriptToolSlot<ExploreParallelDeps>, names: readonly string[],
): Array<Tool<unknown, unknown>> {
  return fanOutTools(builder, slot, names, SPEC, exploreParallel);
}

/** verify_claims when `names` (the script tools the turn offers) holds it; none otherwise. Its verifiers run over the
 *  deps explore_parallel's explorers do, bound in the same slot. */
export function verifyClaimsTools(
  builder: ToolBuilderFactory, slot: ScriptToolSlot<ExploreParallelDeps>, names: readonly string[],
): Array<Tool<unknown, unknown>> {
  return fanOutTools(builder, slot, names, VERIFY_SPEC, verifyClaims);
}

/** What the tool needs for the run of the coder's body `ctx`: its children over the published `crew`, the session's
 *  `rules`, the newest instance as the body starts, from which the spawns of the turn are counted, and the decision
 *  model's judging of what comes back (`judge`, ADR 0052). */
export function exploreParallelDeps(
  ctx: Pick<AgentContext, "spawnBackground" | "memory" | "receive" | "log" | "signal">,
  crew: Pick<Crew, "instances" | "stop">,
  rules: readonly PermissionRule[],
  judge?: FanOutJudge,
): ExploreParallelDeps {
  const runtime = createChildRuntime(ctx, crew);
  return { runtime, clock: orkeonClock(), log: ctx.log, rules, baseline: newestInstance(runtime.instances()),
    cancelled: () => ctx.signal?.IsCancellationRequested === true, judge,
  };
}
