// The deps exploreParallel runs over: a FakeChildRuntime whose explorers report at the first pause, the spawns the
// turn already started as rows of that runtime, and the session's rules.
import type { ExploreParallelDeps } from "../../../../src/crews/main-loop/application/explore-parallel.ts";
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";
import { FakeChildRuntime } from "../../../support/doubles/fake-child-runtime.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { NO_SPAWN_LEFT, exploreBriefDenied } from "../../../../src/crews/main-loop/domain/prompts.ts";

/** The deps, the turn having started `spent` spawns before the call; every explorer reports `report <n> at src/<n>.ts:1`
 *  (n its key's number, a cited report) after the first pause. */
export function exploreSetup(spent: number, rules: PermissionRule[] = []) {
  const runtime = new FakeChildRuntime();
  for (let n = 1; n <= spent; n++) runtime.rows.push({ id: `a${n}`, agent: "01JAGENTID8", state: "completed" });
  runtime.script = (n, rt) => {
    if (n !== 1) return;
    for (const [i, child] of rt.spawned.entries()) {
      rt.memory.set(`main-loop:explore:${i + 1}`, { ok: true, reply: `report ${i + 1} at src/${i + 1}.ts:1` });
      const row = rt.rows.find((r) => r.id === child.id);
      if (row !== undefined) row.state = "completed";
    }
  };
  const deps: ExploreParallelDeps = { runtime, clock: runtime.clock, log: new FakeLogger(), rules, baseline: 0 };
  return { runtime, deps };
}

/** What exploreParallel answers for briefs a, b and c when the turn has room for two: c is not run. */
export const TRIMMED_REPORT =
  `## Brief 1: ok\nreport 1 at src/1.ts:1\n\n## Brief 2: ok\nreport 2 at src/2.ts:1\n\n## Brief 3: refused\n${NO_SPAWN_LEFT}`;

/** What it answers for briefs a, b and c when the turn has no spawn left. */
export const NONE_RUN_REPORT = [1, 2, 3].map((n) => `## Brief ${n}: refused\n${NO_SPAWN_LEFT}`).join("\n\n");

/** A deny rule on the briefs that name b, and the report of a, b and c under it: b refused in its place. */
export const DENY_B: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "input", pattern: "b*" };
export const DENIED_B_REPORT =
  `## Brief 1: ok\nreport 1 at src/1.ts:1\n\n## Brief 2: refused\n${exploreBriefDenied("deny spawn_agent input=b*")}\n\n` +
  "## Brief 3: ok\nreport 2 at src/2.ts:1";

/** A brief with its label and paths, and the input its explorer is handed. */
export const BRIEF_WITH_PATHS = { question: "where is the gate?", label: "gate", paths: ["src/a.ts", "src/b"] };
export const INPUT_WITH_PATHS = JSON.stringify({
  fanOutKey: "main-loop:explore:1", brief: "where is the gate?\n\nStart from: src/a.ts, src/b",
});
