import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { cutAtBreak, cutsApart } from "../../../../src/shared/domain/dev/cut-at-word.ts";
import { cutAtWord } from "../../../../src/shared/domain/text.ts";
import { CUTS_APART_CASES, CUT_AT_BREAK_CASES } from "./cut-at-word.fixtures.ts";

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
