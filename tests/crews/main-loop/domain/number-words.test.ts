// numberWord: the word of a count the digit-free header states.
// Run: node --test tests/crews/main-loop/domain/number-words.test.ts

import { describe, it } from "node:test";
import { strictEqual, throws } from "node:assert";
import { numberWord } from "../../../../src/crews/main-loop/domain/number-words.ts";
import { UNWORDED_COUNTS, WORDED_COUNTS } from "./number-words.fixtures.ts";

describe("numberWord", () => {
  for (const c of WORDED_COUNTS) {
    it(`writes ${c.n} as ${c.word}`, () => {
      // Arrange
      const n = c.n;

      // Act
      const word = numberWord(n);

      // Assert
      strictEqual(word, c.word);
    });
  }

  for (const n of UNWORDED_COUNTS) {
    it(`throws for ${n}, a count with no word`, () => {
      // Arrange
      const count = n;

      // Act
      const act = () => numberWord(count);

      // Assert
      throws(act, RangeError);
    });
  }
});
