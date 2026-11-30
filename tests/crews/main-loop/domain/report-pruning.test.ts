// The pruning of explore_parallel's joined reports, its pure part: the threshold, the sections of a report, the
// questions asked, the scores read back, the sections cut and the report that remains. Run:
//   node --test tests/crews/main-loop/domain/report-pruning.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import {
  JOINED_REPORTS_PRUNE_CHARS, MAX_SECTIONS_JUDGED, prunedReport, relevanceQuestions, relevanceScores, relevanceState,
  reportSections, sectionsToCut,
} from "../../../../src/crews/main-loop/domain/report-pruning.ts";
import {
  CITED_EXCESS, CITED_REPORTS, CUT_CASES, MANY_CITED_CUT, MIDDLE_CUT, PARTIAL_ANSWERS, SECTION_CASES, THREE_SECTIONS, manyCitedSections,
} from "./report-pruning.fixtures.ts";
import { assertCutsFreeTheExcess } from "./report-pruning.assertions.ts";

describe("JOINED_REPORTS_PRUNE_CHARS", () => {
  it("is one file_read's cut, 32 000 characters", () => {
    // Arrange
    const expected = 32_000;

    // Act
    const limit = JOINED_REPORTS_PRUNE_CHARS;

    // Assert
    strictEqual(limit, expected);
  });
});

describe("reportSections", () => {
  for (const c of SECTION_CASES) {
    it(c.name, () => {
      // Arrange
      const text = c.text;

      // Act
      const sections = reportSections(text);

      // Assert
      deepStrictEqual(sections, c.sections);
    });
  }
});

describe("relevanceState", () => {
  it("names the brief's question, then each section under its name", () => {
    // Arrange
    const sections = ["one", "two"];

    // Act
    const state = relevanceState("where is the gate?", sections);

    // Assert
    strictEqual(state, "Question: where is the gate?\n\n[s1]\none\n\n[s2]\ntwo");
  });
});

describe("relevanceQuestions", () => {
  it("asks one yes or no per section, up to the sections one request judges", () => {
    // Arrange
    const count = MAX_SECTIONS_JUDGED + 3;

    // Act
    const questions = relevanceQuestions(count);

    // Assert
    deepStrictEqual([Object.keys(questions).length, questions.s1], [
      MAX_SECTIONS_JUDGED, { type: "noul", criteria: { true: "Section [s1] helps answer the question" } },
    ]);
  });
});

describe("relevanceScores", () => {
  it("reads the probability of each yes, and no score for an answer of another kind", () => {
    // Arrange
    const answers = PARTIAL_ANSWERS;

    // Act
    const scores = relevanceScores(answers, 4);

    // Assert
    deepStrictEqual(scores, [0.8, null, 0.1, null]);
  });

  it("gives no score at all when the model did not answer", () => {
    // Arrange
    const answers = null;

    // Act
    const scores = relevanceScores(answers, 2);

    // Assert
    deepStrictEqual(scores, [null, null]);
  });
});

describe("sectionsToCut", () => {
  for (const c of CUT_CASES) {
    it(c.name, () => {
      // Arrange
      const reports = c.reports;

      // Act
      const cuts = sectionsToCut(reports, c.excess);

      // Assert
      deepStrictEqual(cuts, c.cuts);
    });
  }
});

describe("sectionsToCut, the result's length", () => {
  it("frees the excess on the reports as they are rebuilt, the cut marks and their citations included", () => {
    // Arrange
    const reports = CITED_REPORTS;

    // Act
    const cuts = sectionsToCut(reports, CITED_EXCESS);

    // Assert
    assertCutsFreeTheExcess(reports, cuts, CITED_EXCESS);
  });
});

describe("prunedReport", () => {
  it("keeps the other sections whole and marks the cut with the citations only it held", () => {
    // Arrange
    const cut = [1];

    // Act
    const report = prunedReport(THREE_SECTIONS, cut);

    // Assert
    strictEqual(report, MIDDLE_CUT);
  });

  it("names twelve citations of the cut sections at most and counts the others", () => {
    // Arrange
    const sections = manyCitedSections(14);

    // Act
    const report = prunedReport(sections, [1]);

    // Assert
    strictEqual(report, MANY_CITED_CUT);
  });
});
