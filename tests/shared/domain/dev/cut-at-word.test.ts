import { describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { cutAtBreak, cutAtWord } from "../../../../src/shared/domain/dev/cut-at-word.ts";
import { CUT_AT_BREAK_CASES, CUT_AT_WORD_CASES } from "./cut-at-word.fixtures.ts";

describe("cutAtWord", () => {
  for (const c of CUT_AT_WORD_CASES) {
    it(c.name, () => {
      // Arrange
      const { text, max } = c;

      // Act
      const cut = cutAtWord(text, max);

      // Assert
      strictEqual(cut, c.expected);
    });
  }
});

describe("cutAtBreak", () => {
  for (const c of CUT_AT_BREAK_CASES) {
    it(c.name, () => {
      // Arrange
      const { text, max } = c;

      // Act
      const cut = cutAtBreak(text, max);

      // Assert
      strictEqual(cut, c.expected);
    });
  }
});
