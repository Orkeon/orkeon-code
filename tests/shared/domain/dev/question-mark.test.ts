// Whether a question closes with a question mark, whatever the script.
// Run:  node --test tests/shared/domain/dev/question-mark.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { endsWithQuestionMark } from "../../../../src/shared/domain/dev/question-mark.ts";
import { ENDING_CASES } from "./question-mark.fixtures.ts";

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
