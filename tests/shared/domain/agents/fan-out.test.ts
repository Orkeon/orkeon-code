// The slots of a fan-out: their names, and which waiting calls start on the slots free. Run:
//   node --test tests/shared/domain/agents/fan-out.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { assignSlots, slotNames } from "../../../../src/shared/domain/agents/fan-out.ts";
import { ASSIGN_CASES, SLOTS } from "./fan-out.fixtures.ts";

describe("slotNames", () => {
  it("numbers the slots of an agent from 1", () => {
    // Arrange
    const count = 3;

    // Act
    const names = slotNames("explorer", count);

    // Assert
    deepStrictEqual(names, SLOTS);
  });
});

describe("assignSlots", () => {
  for (const c of ASSIGN_CASES) {
    it(`starts the waiting calls on the free slots in order, ${c.name}`, () => {
      // Arrange
      const busy = new Set(c.busy);

      // Act
      const started = assignSlots(c.waiting, SLOTS, busy);

      // Assert
      deepStrictEqual(started, c.started);
    });
  }
});
