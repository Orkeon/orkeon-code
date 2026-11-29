// The writer's guard: the target its brief names, and the refusal of every write elsewhere. Run:
//   node --test tests/crews/main-loop/domain/writer-guard.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { writerCallRefusal, writerTargetOf } from "../../../../src/crews/main-loop/domain/writer-guard.ts";
import { CALL_CASES, TARGET, TARGET_CASES } from "./writer-guard.fixtures.ts";

describe("writerTargetOf", () => {
  for (const c of TARGET_CASES) {
    it(c.name, () => {
      // Arrange
      const { brief, layout } = c;

      // Act
      const target = writerTargetOf(brief, layout);

      // Assert
      strictEqual(target, c.target);
    });
  }
});

describe("writerCallRefusal", () => {
  for (const c of CALL_CASES) {
    it(c.name, () => {
      // Arrange
      const { tool, input } = c;

      // Act
      const refusal = writerCallRefusal(TARGET, tool, input);

      // Assert
      strictEqual(refusal !== null, c.refused, String(refusal));
    });
  }
});
