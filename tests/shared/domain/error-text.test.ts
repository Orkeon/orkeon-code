// errorText: an error as one line, the whole message kept up to its cut; firstLineOf: its first line alone.
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { errorText, firstLineOf } from "../../../src/shared/domain/error-text.ts";
import { ERROR_TEXT_CASES, FIRST_LINE_CASES } from "./error-text.fixtures.ts";

describe("errorText", () => {
  for (const c of ERROR_TEXT_CASES) {
    it(c.name, () => {
      // Arrange
      const { error } = c;

      // Act
      const text = errorText(error);

      // Assert
      strictEqual(text, c.expected);
    });
  }
});

describe("firstLineOf", () => {
  for (const c of FIRST_LINE_CASES) {
    it(c.name, () => {
      // Arrange
      const { error } = c;

      // Act
      const line = firstLineOf(error);

      // Assert
      strictEqual(line, c.expected);
    });
  }
});
