// The setting that turns on the ranking of the confirmed claims of verify_claims. Run:
//   node --test tests/shared/domain/verify-rank.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { verifyRankOn } from "../../../src/shared/domain/verify-rank.ts";
import { RANK_VALUES } from "./verify-rank.fixtures.ts";

describe("verifyRankOn", () => {
  for (const c of RANK_VALUES) {
    it(c.name, () => {
      // Arrange
      const value = c.value;

      // Act
      const on = verifyRankOn(value);

      // Assert
      strictEqual(on, c.on);
    });
  }
});
