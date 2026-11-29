/// <reference path="../../../crews/.orkeon/orkeon.d.ts" />
// explore_parallel, the main loop's tool that runs several explorers at once (docs/turn.md, "The explorer"). The
// runtime calls a script tool without a context, so the coder's body binds what the tool needs for its run (its
// children, its log, what the turn spent) in a slot before its act, and releases it after; the act's tool pump runs
// the handler on the engine while that body awaits its act, so the context bound there is the turn's own. The
// explorers are background children of the coder's act: the runtime cancels them when the act ends.

import type { ToolBuilderFactory } from "./script-tools.ts";
import { scriptTool, scriptToolSlot } from "./script-tools.ts";
import type { ScriptToolSlot } from "./script-tools.ts";
import { createChildRuntime } from "./child-agents.ts";
import { orkeonClock } from "./wiring.ts";
import { exploreParallel } from "../../../crews/main-loop/application/explore-parallel.ts";
import type { ExploreParallelDeps } from "../../../crews/main-loop/application/explore-parallel.ts";
import { EXPLORE_PARALLEL_TOOL } from "../../domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../domain/agent-policy/permission.ts";
import { newestInstance } from "../../domain/agents/instances.ts";
import {
  EXPLORE_BRIEFS, EXPLORE_EXCLUDED, EXPLORE_EXPECT, EXPLORE_LABEL, EXPLORE_PARALLEL_DESCRIPTION, EXPLORE_PATHS,
  EXPLORE_QUESTION, notSetUpForThisRun,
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

/** The slot the coder's body binds for its run. */
export const exploreParallelSlot = (): ScriptToolSlot<ExploreParallelDeps> => scriptToolSlot<ExploreParallelDeps>();

/** explore_parallel when `names` (the script tools the turn offers) holds it; none otherwise. */
export function exploreParallelTools(
  builder: ToolBuilderFactory, slot: ScriptToolSlot<ExploreParallelDeps>, names: readonly string[],
): Array<Tool<unknown, unknown>> {
  if (!names.includes(EXPLORE_PARALLEL_TOOL)) return [];
  return [scriptTool(builder, SPEC, async (input) => {
    const deps = slot.get();
    if (deps === undefined) return { ok: false, refused: notSetUpForThisRun(EXPLORE_PARALLEL_TOOL) };
    const result = await exploreParallel(input, deps);
    return result.ok ? result.report : { ok: false, refused: result.refused };
  })];
}

/** What the tool needs for the run of the coder's body `ctx`: its children over the published `crew`, the session's
 *  `rules`, and the newest instance as the body starts, from which the spawns of the turn are counted. */
export function exploreParallelDeps(
  ctx: Pick<AgentContext, "spawnBackground" | "memory" | "receive" | "log" | "signal">,
  crew: Pick<Crew, "instances" | "stop">,
  rules: readonly PermissionRule[],
): ExploreParallelDeps {
  const runtime = createChildRuntime(ctx, crew);
  return { runtime, clock: orkeonClock(), log: ctx.log, rules, baseline: newestInstance(runtime.instances()),
    cancelled: () => ctx.signal?.IsCancellationRequested === true,
  };
}
