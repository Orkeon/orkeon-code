// The turn's own reads: which calls count, and the one read the reminder rides on. Run:
//   node --test tests/crews/main-loop/domain/own-reads.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { isOwnRead, remindsAt } from "../../../../src/crews/main-loop/domain/own-reads.ts";
import { OWN_READ_CASES, REMINDS_AT_CASES } from "./own-reads.fixtures.ts";

describe("isOwnRead", () => {
  for (const c of OWN_READ_CASES) {
    it(c.name, () => {
      // Arrange
      const tool = c.tool;

      // Act
      const read = isOwnRead(tool);

      // Assert
      strictEqual(read, c.read);
    });
  }
});

describe("remindsAt", () => {
  for (const c of REMINDS_AT_CASES) {
    it(c.name, () => {
      // Arrange
      const reads = c.reads;

      // Act
      const reminds = remindsAt(reads);

      // Assert
      strictEqual(reminds, c.reminds);
    });
  }
});
