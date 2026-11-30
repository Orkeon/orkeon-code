// The texts of crews/main-loop/domain/prompts.ts whose behaviour docs/turn.md states (ADR 0003), one marker per rule.
import { describe, it } from "node:test";
import { doesNotMatch, match } from "node:assert";
import { exploreParallelTooMany } from "../../../../src/crews/main-loop/domain/prompts.ts";
import { SECOND_CALL_INVITATION, TOO_MANY_BRIEFS_RULES } from "./prompts.fixtures.ts";

describe("exploreParallelTooMany", () => {
  for (const rule of TOO_MANY_BRIEFS_RULES) {
    it(`states the rule: ${rule.name}`, () => {
      // Arrange
      const count = 9;

      // Act
      const refusal = exploreParallelTooMany(count, 8);

      // Assert
      match(refusal, rule.marker);
    });
  }

  it("does not invite a second call for the briefs past the most one call takes", () => {
    // Arrange
    const count = 9;

    // Act
    const refusal = exploreParallelTooMany(count, 8);

    // Assert
    doesNotMatch(refusal, SECOND_CALL_INVITATION);
  });
});
