// explore_parallel's use case: the briefs read, those the session's rules and the turn's spawns leave room for run
// together, the reports joined. Over a FakeChildRuntime. Run:
//   node --test tests/crews/main-loop/application/explore-parallel.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { exploreParallel } from "../../../../src/crews/main-loop/application/explore-parallel.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { EXPLORE_PARALLEL_NO_BRIEFS } from "../../../../src/crews/main-loop/domain/prompts.ts";
import { MAIN_LOOP_BUDGET } from "../../../../src/crews/main-loop/domain/turn-budget.ts";
import {
  BRIEF_WITH_PATHS, DENIED_B_REPORT, DENY_B, INPUT_WITH_PATHS, NONE_RUN_REPORT, TRIMMED_REPORT, exploreSetup,
} from "./explore-parallel.fixtures.ts";

describe("exploreParallel", () => {
  it("counts the spawns the turn already started toward the budget, and reports the brief past it as not run", async () => {
    // Arrange
    const { runtime, deps } = exploreSetup(MAIN_LOOP_BUDGET.spawnedAgents - 2);

    // Act
    const result = await exploreParallel({ briefs: ["a", "b", "c"] }, deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.length], [{ ok: true, report: TRIMMED_REPORT }, 2]);
  });

  it("starts no explorer and reports every brief as not run when the turn has no spawn left", async () => {
    // Arrange
    const { runtime, deps } = exploreSetup(MAIN_LOOP_BUDGET.spawnedAgents);

    // Act
    const result = await exploreParallel({ briefs: ["a", "b", "c"] }, deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.length], [{ ok: true, report: NONE_RUN_REPORT }, 0]);
  });

  it("refuses a brief a deny rule on spawn_agent covers, in its place among the reports, and runs the others", async () => {
    // Arrange
    const { runtime, deps } = exploreSetup(0, [DENY_B]);

    // Act
    const result = await exploreParallel({ briefs: ["a", "b", "c"] }, deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.length], [{ ok: true, report: DENIED_B_REPORT }, 2]);
  });

  it("hands the explorer its brief with the paths it starts from", async () => {
    // Arrange
    const { runtime, deps } = exploreSetup(0);

    // Act
    await exploreParallel({ briefs: [BRIEF_WITH_PATHS] }, deps);

    // Assert
    deepStrictEqual(runtime.spawned.map((s) => s.input), [INPUT_WITH_PATHS]);
  });

  it("refuses a call without briefs, starting no explorer", async () => {
    // Arrange
    const { runtime, deps } = exploreSetup(0);

    // Act
    const result = await exploreParallel({ briefs: [] }, deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.length], [{ ok: false, refused: EXPLORE_PARALLEL_NO_BRIEFS }, 0]);
  });

  it("tells the operator why a call without briefs started no explorer", async () => {
    // Arrange
    const { deps } = exploreSetup(0);

    // Act
    await exploreParallel({ briefs: [] }, deps);

    // Assert
    deepStrictEqual((deps.log as FakeLogger).lines, [`warn: ${EXPLORE_PARALLEL_NO_BRIEFS}`]);
  });
});
