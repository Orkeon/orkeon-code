// The children runChildFanOut runs together, over a FakeChildRuntime that lists each child's row as its spawn returns.
import type { FanOutCall } from "../../../../src/shared/application/agents/child-agent.ts";
import { FakeChildRuntime } from "../../../support/doubles/fake-child-runtime.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";

/** The key of fan-out child `n`. */
export const keyOf = (n: number): string => `main-loop:explore:${n}`;

/** The ceiling of the wait in these cases, past every pause they script: 60 pauses of a second. */
export const CEILING_MS = 60_000;

/** The slots the cases run their children on, four as the main loop's. */
export const SLOTS: readonly string[] = ["explorer-1", "explorer-2", "explorer-3", "explorer-4"];

/** The slot each spawn of the fan-out went to, in the order of the spawns. */
export const spawnedOn = (runtime: FakeChildRuntime): string[] => runtime.spawned.map((s) => s.agent);

/** `count` explorer calls, each input naming its key. */
export function fanOutCalls(count: number): FanOutCall[] {
  return Array.from({ length: count }, (_, i) => ({
    agent: "explorer", key: keyOf(i + 1), input: JSON.stringify({ fanOutKey: keyOf(i + 1), brief: `brief ${i + 1}` }),
  }));
}

/** A fake runtime, and the deps of the fan-out over it. */
export function fanOutSetup() {
  const runtime = new FakeChildRuntime();
  const deps = { runtime, clock: runtime.clock, log: new FakeLogger() };
  return { runtime, deps };
}

/** Child `n` of the fan-out leaves `outcome` under its key and ends. */
export function settle(runtime: FakeChildRuntime, n: number, outcome: unknown): void {
  runtime.memory.set(keyOf(n), outcome);
  end(runtime, n, "completed");
}

/** Child `n` of the fan-out ends as `state`, leaving nothing. */
export function end(runtime: FakeChildRuntime, n: number, state: string): void {
  const row = runtime.rowOf(keyOf(n));
  if (row !== undefined) row.state = state;
}

/** How a fan-out of `calls` children ends, and the keys it retires, in order: a refused spawn's at once, then every
 *  key once the wait is over. */
export const RETIRE_CASES: ReadonlyArray<{
  name: string; calls: number; ceilingMs: number; cancelled: boolean; arrange: (runtime: FakeChildRuntime) => void; retired: string[];
}> = [
  {
    name: "retires the key of a refused spawn at once, and every key once the children are done",
    calls: 3, ceilingMs: CEILING_MS, cancelled: false,
    arrange: (runtime) => {
      runtime.refuseSpawns = [2];
      runtime.script = (n, rt) => {
        if (n === 1) {
          settle(rt, 1, { ok: true, reply: "first" });
          settle(rt, 3, { ok: true, reply: "third" });
        }
      };
    },
    retired: [keyOf(2), keyOf(1), keyOf(2), keyOf(3)],
  },
  {
    name: "retires every key once the ceiling settled the children still out",
    calls: 2, ceilingMs: 3000, cancelled: false,
    arrange: (runtime) => { runtime.stopLeavesFailure = false; },
    retired: [keyOf(1), keyOf(2)],
  },
  {
    name: "retires every key once a cancelled wait settled the children",
    calls: 2, ceilingMs: CEILING_MS, cancelled: false,
    arrange: (runtime) => { runtime.failPauseAt = 1; },
    retired: [keyOf(1), keyOf(2)],
  },
  {
    name: "retires every key before it throws the failure of a cancelled run",
    calls: 2, ceilingMs: CEILING_MS, cancelled: true,
    arrange: (runtime) => { runtime.failPauseAt = 1; },
    retired: [keyOf(1), keyOf(2)],
  },
];
