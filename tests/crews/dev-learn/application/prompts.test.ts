// The learner's instructions: each behaviour pinned by one marker, no host vocabulary,
// none of the material. Run:
//   node --test tests/crews/dev-learn/application/prompts.test.ts
import { describe, it } from "node:test";
import { ok } from "node:assert";

import { LEARN_INSTRUCTIONS, learnHead } from "../../../../src/crews/dev-learn/application/prompts.ts";
import { LEARN_LANGUAGE, freeTextLanguageLine } from "../../../../src/shared/domain/dev/prompts/answer-language.ts";
import { HOST_WORDS, MARKERS, MATERIAL } from "./prompts.fixtures.ts";
import { LANGUAGE_CASES } from "../../../support/fixtures/answer-languages.ts";
import { assertOmits } from "../../../support/assertions/text.ts";

describe("LEARN_INSTRUCTIONS — one marker per behaviour", () => {
  for (const { behaviour, marker } of MARKERS) {
    it(behaviour, () => {
      // Arrange
      const expected = marker;

      // Act
      const text = LEARN_INSTRUCTIONS;

      // Assert
      ok(text.includes(expected), expected);
    });
  }

  it("speaks no host vocabulary", () => {
    // Arrange
    const words = HOST_WORDS;

    // Act
    const text = LEARN_INSTRUCTIONS;

    // Assert
    assertOmits(text, words);
  });

  it("holds none of the material", () => {
    // Arrange
    const material = MATERIAL;

    // Act
    const text = LEARN_INSTRUCTIONS;

    // Assert
    assertOmits(text, material);
  });
});

describe("learnHead — the language of the free text", () => {
  for (const c of LANGUAGE_CASES) {
    for (const problems of [[], ["motif 1: no line"]]) {
      it(`${c.name}, ${problems.length === 0 ? "on the first try" : "on the re-ask"}`, () => {
        // Arrange
        const material = { axis: "Test", table: "", refused: [], owners: [], language: c.language };

        // Act
        const head = learnHead(material, problems);

        // Assert
        ok(head.split("\n").includes(freeTextLanguageLine(c.language, LEARN_LANGUAGE)), head);
      });
    }
  }
});
