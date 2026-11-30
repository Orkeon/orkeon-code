// Several children run at once (explore_parallel): one wait for all, each known by the row its spawn made. Over a fake
// ChildRuntime whose pause moves a fake clock. Run:
//   node --test tests/shared/application/agents/child-agent.fan-out.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, rejects } from "node:assert";

import { runChildFanOut } from "../../../../src/shared/application/agents/child-agent.ts";
import { MAX_EARLY_WAKES } from "../../../../src/shared/application/agents/child-agent.ts";
import { CHILD_ENDED_WITHOUT_REPLY, NO_FAN_OUT_ROOM, fanOutTimedOut, waitReturnedAtOnce } from "../../../../src/shared/application/agents/messages.ts";
import { CEILING_MS, RETIRE_CASES, SLOTS, end, fanOutCalls, fanOutSetup, keyOf, settle, spawnedOn } from "./child-agent.fan-out.fixtures.ts";

describe("runChildFanOut", () => {
  it("returns every settled child in the order of the calls, whichever ends first", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.script = (n, rt) => {
      if (n === 1) settle(rt, 2, { ok: true, reply: "second" });
      if (n === 2) settle(rt, 1, { ok: true, reply: "first" });
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual(settled, [{ status: "ok", reply: "first" }, { status: "ok", reply: "second" }]);
  });

  it("keeps the others when one child fails", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.script = (n, rt) => {
      if (n === 1) settle(rt, 1, { ok: false, error: "explorer: out of iterations" });
      if (n === 2) settle(rt, 2, { ok: true, reply: "second" });
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual(settled, [{ status: "failed", error: "explorer: out of iterations" }, { status: "ok", reply: "second" }]);
  });

  it("stops every running child and marks it cancelled when the wait is cancelled, keeping what settled", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.stopLeavesFailure = false;
    runtime.failPauseAt = 2;
    runtime.script = (n, rt) => {
      if (n === 1) settle(rt, 1, { ok: true, reply: "first" });
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(3), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual([settled, runtime.stops], [[
      { status: "ok", reply: "first" },
      { status: "cancelled", error: "The operation was canceled." },
      { status: "cancelled", error: "The operation was canceled." },
    ], ["a2", "a3"]]);
  });

  it("stops the children, forgets the keys and throws the failure again when the run itself was cancelled", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.failPauseAt = 1;

    // Act
    const run = runChildFanOut({ ...deps, cancelled: () => true }, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    await rejects(run, { message: runtime.pauseFailure });
    deepStrictEqual([runtime.stops, runtime.deleted], [["a1", "a2"], [keyOf(1), keyOf(2)]]);
  });

  it("settles the calls as cancelled and throws again when a spawn fails because the run was cancelled", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.refuseSpawns = [2];
    runtime.spawnRefusal = "The operation was canceled.";

    // Act
    const run = runChildFanOut({ ...deps, cancelled: () => true }, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    await rejects(run, { message: runtime.spawnRefusal });
    deepStrictEqual([runtime.stops, runtime.retired], [["a1"], [keyOf(1), keyOf(2)]]);
  });

  it("reports a refused spawn and runs the rest", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.refuseSpawns = [2];
    runtime.script = (n, rt) => {
      if (n === 1) {
        settle(rt, 1, { ok: true, reply: "first" });
        settle(rt, 3, { ok: true, reply: "third" });
      }
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(3), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual(settled, [
      { status: "ok", reply: "first" },
      { status: "refused", error: "spawned-agents budget exhausted" },
      { status: "ok", reply: "third" },
    ]);
  });

  it("settles as failed a child whose row ended without leaving an outcome", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.script = (n, rt) => {
      if (n === 1) {
        end(rt, 1, "failed");
        settle(rt, 2, { ok: true, reply: "second" });
      }
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual(settled, [{ status: "failed", error: CHILD_ENDED_WITHOUT_REPLY }, { status: "ok", reply: "second" }]);
  });

  it("stops the children still out at the ceiling and settles them as failed, keeping what settled", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.stopLeavesFailure = false;
    runtime.script = (n, rt) => {
      if (n === 1) settle(rt, 1, { ok: true, reply: "first" });
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), 3000, SLOTS);

    // Assert
    deepStrictEqual([settled, runtime.stops, runtime.pauses], [
      [{ status: "ok", reply: "first" }, { status: "failed", error: fanOutTimedOut("explorer", 3) }], ["a2"], 3,
    ]);
  });

  it("gives up after pauses in a row that return at once, stopping the children still out", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.advance = false;
    runtime.stopLeavesFailure = false;

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    const why = waitReturnedAtOnce("explorer", MAX_EARLY_WAKES);
    deepStrictEqual([settled, runtime.stops], [[{ status: "failed", error: why }, { status: "failed", error: why }], ["a1", "a2"]]);
  });

  it("stops no child whose row it never saw when the wait is cancelled", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.stopLeavesFailure = false;
    runtime.rowless = [1];
    runtime.failPauseAt = 1;

    // Act
    await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual(runtime.stops, ["a1"]);
  });

  it("forgets the key of every child once the wait is over", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.script = (n, rt) => {
      if (n === 1) {
        settle(rt, 1, { ok: true, reply: "first" });
        settle(rt, 2, { ok: false, error: "explorer: out of iterations" });
      }
    };

    // Act
    await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, SLOTS);

    // Assert
    deepStrictEqual([runtime.deleted, runtime.memory.size], [[keyOf(1), keyOf(2)], 0]);
  });

  it("starts a waiting call on the slot a settled child frees, never two children on one slot", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.script = (n, rt) => {
      if (n === 1) settle(rt, 2, { ok: true, reply: "second" });
      if (n === 2) {
        settle(rt, 1, { ok: true, reply: "first" });
        settle(rt, 3, { ok: true, reply: "third" });
      }
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(3), CEILING_MS, ["explorer-1", "explorer-2"]);

    // Assert
    deepStrictEqual([settled.map((s) => s.status), spawnedOn(runtime)], [
      ["ok", "ok", "ok"], ["explorer-1", "explorer-2", "explorer-2"],
    ]);
  });

  it("hands the slot of a refused spawn to the next waiting call at once", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.refuseSpawns = [1];
    runtime.script = (n, rt) => {
      if (n === 1) settle(rt, 2, { ok: true, reply: "second" });
    };

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, ["explorer-1"]);

    // Assert
    deepStrictEqual([settled, spawnedOn(runtime)], [
      [{ status: "refused", error: "spawned-agents budget exhausted" }, { status: "ok", reply: "second" }],
      ["explorer-1"],
    ]);
  });

  it("settles as failed at the ceiling a call still waiting for a slot, never starting it", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();
    runtime.stopLeavesFailure = false;

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), 2000, ["explorer-1"]);

    // Assert
    const why = fanOutTimedOut("explorer", 2);
    deepStrictEqual([settled, spawnedOn(runtime), runtime.stops], [
      [{ status: "failed", error: why }, { status: "failed", error: why }], ["explorer-1"], ["a1"],
    ]);
  });

  it("refuses every call at once, spawning none, when no slot is left to it", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();

    // Act
    const settled = await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, []);

    // Assert
    deepStrictEqual([settled, runtime.spawned], [
      [{ status: "refused", error: NO_FAN_OUT_ROOM }, { status: "refused", error: NO_FAN_OUT_ROOM }], [],
    ]);
  });
});

describe("runChildFanOut, with no slot left", () => {
  it("retires the key of every call it refuses", async () => {
    // Arrange
    const { runtime, deps } = fanOutSetup();

    // Act
    await runChildFanOut(deps, fanOutCalls(2), CEILING_MS, []);

    // Assert
    deepStrictEqual(runtime.retired, [keyOf(1), keyOf(2)]);
  });
});

describe("runChildFanOut, the keys it retires", () => {
  for (const c of RETIRE_CASES) {
    it(c.name, async () => {
      // Arrange
      const { runtime, deps } = fanOutSetup();
      c.arrange(runtime);

      // Act
      await runChildFanOut({ ...deps, cancelled: () => c.cancelled }, fanOutCalls(c.calls), c.ceilingMs, SLOTS).catch(() => undefined);

      // Assert
      deepStrictEqual(runtime.retired, c.retired);
    });
  }
});
