// The `effort` input of a headless turn, read where the turn uses it. Run:
//   node --test tests/crews/main-loop/application/run-main-loop.effort-input.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { runMainLoop } from "../../../../src/crews/main-loop/application/run-main-loop.ts";
import { EXPLICIT_PLAN, turnSetup } from "./run-main-loop.fixtures.ts";
import { assertLogged } from "./run-main-loop.assertions.ts";
import { EFFORT_INPUT_ACT_CASES, INPUT_HIGH_FLAGS_LINE } from "./run-main-loop.effort-input.fixtures.ts";

describe("runMainLoop — the effort input on an empty session", () => {
  for (const c of EFFORT_INPUT_ACT_CASES) {
    it(c.name, async () => {
      // Arrange
      const { llm, deps } = turnSetup();
      const input = c.effort === undefined ? { prompt: "go" } : { prompt: "go", effort: c.effort };

      // Act
      await runMainLoop(input, EXPLICIT_PLAN, deps);

      // Assert
      const { maxIterations, effort } = llm.acts[0].request;
      deepStrictEqual({ maxIterations, effort }, c.act);
    });
  }

  it("says in the flags line that the level came from the input", async () => {
    // Arrange
    const { log, deps } = turnSetup();

    // Act
    await runMainLoop({ prompt: "go", effort: "high" }, EXPLICIT_PLAN, deps);

    // Assert
    assertLogged(log.lines, INPUT_HIGH_FLAGS_LINE);
  });
});
