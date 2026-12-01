// The spec writer's prompt: one marker per rule of form it states, so that no limit code checks is met first as a
// refusal. Run:  node --test tests/crews/dev-spec/application/prompts.test.ts
import { describe, it } from "node:test";
import { ok } from "node:assert";

import { specPromptHead } from "../../../../src/crews/dev-spec/application/prompts.ts";
import { FORM_MARKERS } from "./prompts.fixtures.ts";
import { LANGUAGE_CASES } from "../../../support/fixtures/answer-languages.ts";
import { SPEC_LANGUAGE, freeTextLanguageLine } from "../../../../src/shared/domain/dev/prompts/answer-language.ts";
import { assertHasLine } from "../../../support/assertions/text.ts";

describe("specPromptHead — the form code checks", () => {
  for (const [rule, marker] of FORM_MARKERS) {
    it(`says ${rule}`, () => {
      // Arrange
      const code = "prune";

      // Act
      const head = specPromptHead(code, "draft", [], [], [], "").join("\n");

      // Assert
      ok(head.includes(marker), marker);
    });
  }
});

describe("specPromptHead — the language of the free text", () => {
  for (const mode of ["draft", "revision", "fold"] as const) {
    for (const c of LANGUAGE_CASES) {
      it(`${c.name}, in the ${mode}`, () => {
        // Arrange
        const expected = freeTextLanguageLine(c.language, SPEC_LANGUAGE);

        // Act
        const head = specPromptHead("prune", mode, [], [], [], c.language);

        // Assert
        assertHasLine(head, expected);
      });
    }
  }
});
