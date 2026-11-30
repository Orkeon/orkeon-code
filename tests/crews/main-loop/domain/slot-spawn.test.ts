// A raw spawn_agent of the turn read for the slot of a fan-out tool it names. Run:
//   node --test tests/crews/main-loop/domain/slot-spawn.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { spawnedSlot } from "../../../../src/crews/main-loop/domain/slot-spawn.ts";
import { SLOT_SPAWN_CASES } from "./slot-spawn.fixtures.ts";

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
