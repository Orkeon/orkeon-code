// The planner's instructions: each behaviour pinned by one marker. Run:
//   node --test tests/crews/dev-plan/application/prompts.test.ts
import { describe, it } from "node:test";
import { ok } from "node:assert";

import { PLAN_INSTRUCTIONS, materialHead } from "../../../../src/crews/dev-plan/application/prompts.ts";
import { CODE_KEEPS_REPOSITORY_CONVENTIONS, PLAN_LANGUAGE, freeTextLanguageLine } from "../../../../src/shared/domain/dev/prompts/answer-language.ts";
import { MATERIAL, PLAN_MARKERS } from "./prompts.fixtures.ts";
import { LANGUAGE_CASES } from "../../../support/fixtures/answer-languages.ts";
import { assertHasLine } from "../../../support/assertions/text.ts";

describe("PLAN_INSTRUCTIONS — one marker per behaviour", () => {
  for (const [behaviour, marker] of PLAN_MARKERS) {
    it(behaviour, () => {
      // Arrange
      const instructions = PLAN_INSTRUCTIONS;

      // Act
      const text = instructions.toLowerCase();

      // Assert
      ok(text.includes(marker.toLowerCase()), marker);
    });
  }
});

describe("materialHead — the language of the free text", () => {
  for (const kind of ["spec", "change"] as const) {
    for (const c of LANGUAGE_CASES) {
      it(`${c.name}, from a ${kind}`, () => {
        // Arrange
        const material = { ...MATERIAL, kind, language: c.language };

        // Act
        const head = materialHead(material);

        // Assert
        assertHasLine(head, freeTextLanguageLine(c.language, PLAN_LANGUAGE));
      });
    }
  }
});

describe("materialHead — the code of the plan", () => {
  for (const kind of ["spec", "change"] as const) {
    it(`says the names of tests follow the repository's conventions, from a ${kind}`, () => {
      // Arrange
      const material = { ...MATERIAL, kind, language: "French" };

      // Act
      const head = materialHead(material);

      // Assert
      assertHasLine(head, CODE_KEEPS_REPOSITORY_CONVENTIONS);
    });
  }
});
