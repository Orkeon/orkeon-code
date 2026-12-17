// The general functions over a text (shared/domain/text.ts). Run:
//   node --test tests/shared/domain/text.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { cutAtWord, foldText, oneLine, sliceWhole } from "../../../src/shared/domain/text.ts";
import { CUT_AT_WORD_CASES, FOLD_CASES, ONE_LINE_CASES, SLICE_WHOLE_CASES } from "./text.fixtures.ts";

describe("foldText", () => {
  for (const c of FOLD_CASES) {
    it(`folds case and diacritics: ${c.name}`, () => {
      // Arrange
      const { text } = c;

      // Act
      const folded = foldText(text);

      // Assert
      strictEqual(folded, c.expected);
    });
  }
});

describe("oneLine", () => {
  for (const c of ONE_LINE_CASES) {
    it(c.name, () => {
      // Arrange
      const { text } = c;

      // Act
      const line = oneLine(text);

      // Assert
      strictEqual(line, c.expected);
    });
  }
});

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

describe("sliceWhole", () => {
  for (const c of SLICE_WHOLE_CASES) {
    it(c.name, () => {
      // Arrange
      const { text, max } = c;

      // Act
      const head = sliceWhole(text, max);

      // Assert
      strictEqual(head, c.expected);
    });
  }
});
