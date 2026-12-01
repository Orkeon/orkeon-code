// isCancellation: the run's cancellation told from a failure, whatever shape the runtime throws it in.
// Run:  node --test tests/shared/domain/cancellation.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { isCancellation } from "../../../src/shared/domain/cancellation.ts";
import { CANCELLATION_CASES } from "./cancellation.fixtures.ts";

describe("isCancellation", () => {
  for (const c of CANCELLATION_CASES) {
    it(c.name, () => {
      // Arrange
      const { error } = c;

      // Act
      const cancelled = isCancellation(error);

      // Assert
      strictEqual(cancelled, c.expected);
    });
  }
});
