// The route of the turn's own act (route.turn), read where the turn uses it. Run:
//   node --test tests/crews/main-loop/application/run-main-loop.route.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { runMainLoop } from "../../../../src/crews/main-loop/application/run-main-loop.ts";
import { MODEL_PREFERENCE_STATE_KEY } from "../../../../src/shared/domain/session-keys.ts";
import { FakeActRoute } from "../../../support/doubles/fake-act-route.ts";
import { EXPLICIT_PLAN, turnSetup } from "./run-main-loop.fixtures.ts";
import { MOVED_TO_SMALL, ROUTED_EFFORT_CASES } from "./run-main-loop.route.fixtures.ts";

describe("runMainLoop — the route of the turn's own act", () => {
  it("asks the route once, under the crew's name, with the request", async () => {
    // Arrange
    const { deps } = turnSetup();
    const route = new FakeActRoute();

    // Act
    await runMainLoop({ prompt: "fix the parser" }, EXPLICIT_PLAN, { ...deps, route: route.route });

    // Assert
    deepStrictEqual(route.asked, [{ crew: "main-loop", brief: "fix the parser" }]);
  });

  it("runs the act on the profile the route answers", async () => {
    // Arrange
    const { llm, deps } = turnSetup();
    const route = new FakeActRoute();
    route.answer = MOVED_TO_SMALL;

    // Act
    await runMainLoop({ prompt: "go" }, EXPLICIT_PLAN, { ...deps, route: route.route });

    // Assert
    strictEqual(llm.acts[0].request.profile, "small");
  });

  it("names no profile to the act when the route leaves it where it is", async () => {
    // Arrange
    const { llm, deps } = turnSetup();
    const route = new FakeActRoute();

    // Act
    await runMainLoop({ prompt: "go" }, EXPLICIT_PLAN, { ...deps, route: route.route });

    // Assert
    strictEqual("profile" in llm.acts[0].request, false);
  });

  it("runs the act a stop check asks for on the same profile, without asking the route again", async () => {
    // Arrange
    const { llm, deps } = turnSetup();
    llm.answers = ["done", "VERDICT: fine"];
    const route = new FakeActRoute();
    route.answer = MOVED_TO_SMALL;

    // Act
    await runMainLoop({ prompt: "audit", closingLine: "VERDICT:" }, EXPLICIT_PLAN, { ...deps, route: route.route });

    // Assert
    deepStrictEqual([llm.acts.map((act) => act.request.profile), route.asked.length], [["small", "small"], 1]);
  });

  it("asks no route under a /model override", async () => {
    // Arrange
    const { store, deps } = turnSetup();
    store.state.set(MODEL_PREFERENCE_STATE_KEY, "some-model");
    const route = new FakeActRoute();

    // Act
    await runMainLoop({ prompt: "go" }, EXPLICIT_PLAN, { ...deps, route: route.route });

    // Assert
    strictEqual(route.asked.length, 0);
  });

  for (const c of ROUTED_EFFORT_CASES) {
    it(c.name, async () => {
      // Arrange
      const { llm, deps } = turnSetup();
      const route = new FakeActRoute();
      route.answer = { profile: null, effort: c.picked };
      const input = c.input === undefined ? { prompt: "go" } : { prompt: "go", effort: c.input };

      // Act
      await runMainLoop(input, EXPLICIT_PLAN, { ...deps, route: route.route });

      // Assert
      strictEqual(llm.acts[0].request.effort, c.sent);
    });
  }

  it("keeps the iterations of the level in place when the route picks a lower level", async () => {
    // Arrange
    const { llm, deps } = turnSetup();
    const route = new FakeActRoute();
    route.answer = { profile: null, effort: "low" };

    // Act
    await runMainLoop({ prompt: "go", effort: "high" }, EXPLICIT_PLAN, { ...deps, route: route.route });

    // Assert
    strictEqual(llm.acts[0].request.maxIterations, 80);
  });
});
