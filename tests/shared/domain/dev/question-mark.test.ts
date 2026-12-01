// Whether a question closes with a question mark, whatever the script, and the question without it.
// Run:  node --test tests/shared/domain/dev/question-mark.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { endsWithQuestionMark, withoutFinalQuestionMark } from "../../../../src/shared/domain/dev/question-mark.ts";
import { ENDING_CASES, STRIP_CASES } from "./question-mark.fixtures.ts";

describe("endsWithQuestionMark", () => {
  for (const c of ENDING_CASES) {
    it(c.name, () => {
      // Arrange
      const text = c.text;

      // Act
      const ends = endsWithQuestionMark(text);

      // Assert
      strictEqual(ends, c.expected);
    });
  }
});

describe("withoutFinalQuestionMark", () => {
  for (const c of STRIP_CASES) {
    it(c.name, () => {
      // Arrange
      const text = c.text;

      // Act
      const stripped = withoutFinalQuestionMark(text);

      // Assert
      strictEqual(stripped, c.expected);
    });
  }
});
