// The route of the main turn's own act (route.turn), over fakes. Run:
//   node --test tests/shared/application/agents/route-agent.turn.test.ts
import { deepStrictEqual, strictEqual } from "node:assert";
import { describe, it } from "node:test";

import { NOT_MOVED, turnRoute } from "../../../../src/shared/application/agents/route-agent.ts";
import { FakeActRoute } from "../../../support/doubles/fake-act-route.ts";
import { FakeConfigStore } from "../../../support/doubles/fake-config-store.ts";
import { MIN_EFFORT_CASES, TURN_OFF_SETTINGS, TURN_TASK, UNSURE_CASES } from "./route-agent.turn.fixtures.ts";

describe("turnRoute", () => {
  it("answers what the route answers when route.turn is on", async () => {
    // Arrange
    const config = new FakeConfigStore();
    config.values = { "route.turn": "on" };
    const inner = new FakeActRoute();
    inner.answer = { profile: "small", effort: "low" };

    // Act
    const routed = await turnRoute(config, inner.route)(TURN_TASK);

    // Assert
    deepStrictEqual([routed, inner.asked], [{ profile: "small", effort: "low" }, [TURN_TASK]]);
  });

  for (const c of TURN_OFF_SETTINGS) {
    it(`leaves the act where it is and asks nothing when route.turn is ${c.name}`, async () => {
      // Arrange
      const config = new FakeConfigStore();
      if (c.value !== null) config.values = { "route.turn": c.value };
      const inner = new FakeActRoute();
      inner.answer = { profile: "small", effort: "low" };

      // Act
      const routed = await turnRoute(config, inner.route)(TURN_TASK);

      // Assert
      deepStrictEqual([routed, inner.asked], [NOT_MOVED, []]);
    });
  }

  it("leaves the act where it is when the setting cannot be read", async () => {
    // Arrange
    const config = new FakeConfigStore();
    config.failure = new Error("no settings");
    const inner = new FakeActRoute();

    // Act
    const routed = await turnRoute(config, inner.route)(TURN_TASK);

    // Assert
    deepStrictEqual([routed, inner.asked], [NOT_MOVED, []]);
  });

  for (const c of MIN_EFFORT_CASES) {
    it(c.name, async () => {
      // Arrange
      const config = new FakeConfigStore();
      config.values = c.floor === null ? { "route.turn": "on" } : { "route.turn": "on", "route.turn.minEffort": c.floor };
      const inner = new FakeActRoute();
      inner.answer = { profile: null, effort: c.picked };

      // Act
      const routed = await turnRoute(config, inner.route)(TURN_TASK);

      // Assert
      strictEqual(routed.effort, c.effort);
    });
  }

  for (const c of UNSURE_CASES) {
    it(c.name, async () => {
      // Arrange
      const config = new FakeConfigStore();
      config.values = { "route.turn": "on", ...c.settings };
      const inner = new FakeActRoute();
      inner.answer = c.answer;

      // Act
      const routed = await turnRoute(config, inner.route)(TURN_TASK);

      // Assert
      deepStrictEqual(routed, c.routed);
    });
  }
});
