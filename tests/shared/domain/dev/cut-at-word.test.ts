import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { cutAtBreak, cutAtWord, cutsApart, sliceWhole } from "../../../../src/shared/domain/dev/cut-at-word.ts";
import { CUTS_APART_CASES, CUT_AT_BREAK_CASES, CUT_AT_WORD_CASES, SLICE_WHOLE_CASES } from "./cut-at-word.fixtures.ts";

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

describe("cutsApart", () => {
  for (const c of CUTS_APART_CASES) {
    it(c.name, () => {
      // Arrange
      const { texts, max } = c;

      // Act
      const cuts = cutsApart(texts, (t) => cutAtWord(t, max));

      // Assert
      deepStrictEqual(cuts, c.expected);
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
