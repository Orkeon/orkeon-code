// What follows each answer of a batch's chain. Run:
//   node --test tests/shared/domain/dev/batch-hop.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { nextBatchHop } from "../../../../src/shared/domain/dev/batch-hop.ts";
import { HOP_CASES } from "./batch-hop.fixtures.ts";

describe("nextBatchHop", () => {
  for (const c of HOP_CASES) {
    it(c.name, () => {
      // Arrange
      const { outcome } = c;

      // Act
      const hop = nextBatchHop(outcome);

      // Assert
      deepStrictEqual(hop, c.expected);
    });
  }
});
