// What /assistant declares about its turns (commands/_lib/session/assistant.ts).
// Run: node --test tests/commands/_lib/session/assistant.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { MAX_WAITING_TURNS } from "../../../../src/commands/_lib/session/assistant.ts";

describe("MAX_WAITING_TURNS", () => {
  it("keeps three lines waiting at most, so a runaway paste queues no dozen turns", () => {
    // Arrange
    const expected = 3;

    // Act
    const kept = MAX_WAITING_TURNS;

    // Assert
    strictEqual(kept, expected);
  });
});
