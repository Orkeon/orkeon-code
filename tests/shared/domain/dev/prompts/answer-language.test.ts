// The language line of the dev prompts: the language it names for each crew's scope, what it keeps as given whatever
// the language, the rules a scope adds, and the code line of the prompts that ask for code.
// Run:  node --test tests/shared/domain/dev/prompts/answer-language.test.ts
import { describe, it } from "node:test";
import { assertMentions } from "../../../../support/assertions/text.ts";

import { CODE_KEEPS_REPOSITORY_CONVENTIONS, freeTextLanguageLine } from "../../../../../src/shared/domain/dev/prompts/answer-language.ts";
import { CODE_MARKER, KEPT_MARKERS, NOT_FREE, OWN_RULES, SCOPES, SET_MARKER } from "./answer-language.fixtures.ts";
import { assertCodeLineApart, assertNotFree } from "./answer-language.assertions.ts";

describe("freeTextLanguageLine — the language of the free text", () => {
  for (const { crew, scope } of SCOPES) {
    it(`names the session's language when answer.language is set, for ${crew}`, () => {
      // Arrange
      const language = "French";

      // Act
      const line = freeTextLanguageLine(language, scope);

      // Assert
      assertMentions(line, [SET_MARKER]);
    });
  }

  for (const { crew, scope, fallback } of SCOPES) {
    it(`names the scope's fallback when answer.language is unset, for ${crew}`, () => {
      // Arrange
      const language = "";

      // Act
      const line = freeTextLanguageLine(language, scope);

      // Assert
      assertMentions(line, [fallback]);
    });
  }
});

describe("freeTextLanguageLine — what stays as given", () => {
  for (const { crew, scope } of SCOPES) {
    for (const [rule, marker] of KEPT_MARKERS) {
      it(`says ${rule}, for ${crew}`, () => {
        // Arrange
        const language = "French";

        // Act
        const line = freeTextLanguageLine(language, scope);

        // Assert
        assertMentions(line, [marker]);
      });
    }
  }
});

describe("freeTextLanguageLine — the rules of a scope", () => {
  for (const c of OWN_RULES) {
    it(c.name, () => {
      // Arrange
      const language = "French";

      // Act
      const line = freeTextLanguageLine(language, c.scope);

      // Assert
      assertMentions(line, [c.marker]);
    });
  }

  for (const c of NOT_FREE) {
    it(c.name, () => {
      // Arrange
      const language = "French";

      // Act
      const line = freeTextLanguageLine(language, c.scope);

      // Assert
      assertNotFree(line, c.word);
    });
  }
});

describe("CODE_KEEPS_REPOSITORY_CONVENTIONS — the code of a prompt that asks for it", () => {
  for (const { crew, scope } of SCOPES) {
    it(`says the code follows the repository's conventions in a line of its own, never the language line of ${crew}`, () => {
      // Arrange
      const codeLine = CODE_KEEPS_REPOSITORY_CONVENTIONS;

      // Act
      const line = freeTextLanguageLine("French", scope);

      // Assert
      assertCodeLineApart(line, codeLine, CODE_MARKER);
    });
  }
});
