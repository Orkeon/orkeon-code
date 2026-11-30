// A raw spawn_agent of the turn read for the slot of a fan-out tool it names, and for the agent it names. Run:
//   node --test tests/crews/main-loop/domain/slot-spawn.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { spawnedAgent, spawnedSlot } from "../../../../src/crews/main-loop/domain/slot-spawn.ts";
import { SLOT_SPAWN_CASES, SPAWNED_AGENT_CASES } from "./slot-spawn.fixtures.ts";

describe("spawnedSlot", () => {
  for (const c of SLOT_SPAWN_CASES) {
    it(c.name, () => {
      // Arrange
      const { tool, input } = c;

      // Act
      const slot = spawnedSlot(tool, input);

      // Assert
      strictEqual(slot, c.slot);
    });
  }
});

describe("spawnedAgent", () => {
  for (const c of SPAWNED_AGENT_CASES) {
    it(c.name, () => {
      // Arrange
      const { tool, input } = c;

      // Act
      const agent = spawnedAgent(tool, input);

      // Assert
      strictEqual(agent, c.agent);
    });
  }
});
