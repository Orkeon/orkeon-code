// The change brief writer's prompt: one marker per rule of a question's form it states, so that no limit code checks
// is met first as a refusal. Run:  node --test tests/crews/dev-change/application/prompts.test.ts
import { describe, it } from "node:test";
import { ok } from "node:assert";

import { changePromptHead } from "../../../../src/crews/dev-change/application/prompts.ts";
import { QUESTION_MARKERS } from "./prompts.fixtures.ts";
import { LANGUAGE_CASES } from "../../../support/fixtures/answer-languages.ts";
import { SPEC_LANGUAGE, freeTextLanguageLine } from "../../../../src/shared/domain/dev/prompts/answer-language.ts";
import { assertHasLine } from "../../../support/assertions/text.ts";

describe("changePromptHead — the form of a question", () => {
  for (const [rule, marker] of QUESTION_MARKERS) {
    it(`says ${rule}`, () => {
      // Arrange
      const code = "map-cache";

      // Act
      const head = changePromptHead(code, "bug", "draft", [], [], [], "").join("\n");

      // Assert
      ok(head.includes(marker), marker);
    });
  }
});

describe("changePromptHead — the language of the free text", () => {
  for (const mode of ["draft", "revision", "fold"] as const) {
    for (const c of LANGUAGE_CASES) {
      it(`${c.name}, in the ${mode}`, () => {
        // Arrange
        const expected = freeTextLanguageLine(c.language, SPEC_LANGUAGE);

        // Act
        const head = changePromptHead("map-cache", "bug", mode, [], [], [], c.language);

        // Assert
        assertHasLine(head, expected);
      });
    }
  }
});
