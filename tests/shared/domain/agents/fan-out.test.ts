// The slots of a fan-out: their names, and which waiting calls start on the slots free. Run:
//   node --test tests/shared/domain/agents/fan-out.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { assignSlots, orchestratorRoom, slotNames, treeSpawnsLeft } from "../../../../src/shared/domain/agents/fan-out.ts";
import { ASSIGN_CASES, ROOM_CASES, SLOTS, SPAWNS_CASES } from "./fan-out.fixtures.ts";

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

describe("orchestratorRoom", () => {
  for (const c of ROOM_CASES) {
    it(`leaves the children what the waiting bodies do not hold, ${c.name}`, () => {
      // Arrange
      const { active, concurrency, slots } = c;

      // Act
      const room = orchestratorRoom(active, concurrency, slots);

      // Assert
      strictEqual(room, c.room);
    });
  }
});

describe("treeSpawnsLeft", () => {
  for (const c of SPAWNS_CASES) {
    it(`counts the spawns of the whole tree against its budget, ${c.name}`, () => {
      // Arrange
      const { newest, baseline } = c;

      // Act
      const left = treeSpawnsLeft(8, newest, baseline);

      // Assert
      strictEqual(left, c.left);
    });
  }
});
