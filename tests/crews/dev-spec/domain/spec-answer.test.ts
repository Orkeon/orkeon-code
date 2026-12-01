// checkSpecAnswer and renderSpec: a valid answer passes and renders a file /dev-plan's parser reads back (title,
// UC/BR ids, statements, open questions, decisions); each self-check of the template refuses its own fault.
// Run:  node --test tests/crews/dev-spec/domain/spec-answer.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { parsePlanSource } from "../../../../src/shared/domain/dev/spec-format.ts";
import { parseDecisions, parseOpenQuestions } from "../../../../src/shared/domain/dev/questions.ts";
import { checkSpecAnswer } from "../../../../src/crews/dev-spec/domain/spec-answer.ts";
import { renderSpec } from "../../../../src/crews/dev-spec/domain/spec-render.ts";
import { ACCENTED_BUSINESS_WORDS, DECIDED_Q1, LONG_NAME_CASES, OPEN_Q2, REFUSED_SPECS, SPEC_IDS, specWithData, specWithOptions, specWithTermInQuestionOnly, specWithTopic, validSpec } from "./spec-answer.fixtures.ts";
import { assertData, assertFirstOptions, assertFirstTopic, assertNamed, assertNoProblem, assertProblems } from "./spec-answer.assertions.ts";

describe("checkSpecAnswer", () => {
  it("accepts a valid answer", () => {
    // Arrange
    const answer = validSpec();

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertNoProblem(result);
  });

  for (const c of REFUSED_SPECS) {
    it(`refuses ${c.name}`, () => {
      // Arrange
      const answer = c.answer();

      // Act
      const result = checkSpecAnswer(answer);

      // Assert
      assertProblems(result, c.problems);
    });
  }

  for (const c of ACCENTED_BUSINESS_WORDS) {
    it(c.name, () => {
      // Arrange
      const answer = { ...validSpec(), context: c.context };

      // Act
      const result = checkSpecAnswer(answer);

      // Assert
      assertNoProblem(result);
    });
  }

  it("accepts a term of the vocabulary that only an open question names", () => {
    // Arrange
    const answer = specWithTermInQuestionOnly();

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertNoProblem(result);
  });
});

describe("checkSpecAnswer — repaired without a second call", () => {
  it("leaves empty a data source and an importance outside their lists, a known one in lower case", () => {
    // Arrange
    const answer = specWithData([
      { datum: "Cut-off", description: "the date", source: "Command line", importance: "High" },
      { datum: "Entry", description: "one row", source: "Entered", importance: "essential" },
    ]);

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertData(result, [["", ""], ["entered", "essential"]]);
  });

  it("accepts a technical word in a question, which is asked and not specified", () => {
    // Arrange
    const spec = validSpec();
    const answer = { ...spec, questions: spec.questions.map((q, i) => (i === 0 ? { ...q, question: "Does quiet mode keep the exit code?" } : q)) };

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertNoProblem(result);
  });

  it("turns a long dash of the name into a hyphen", () => {
    // Arrange
    const answer = { ...validSpec(), name: "Prune — old" };

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    strictEqual(result.ok ? result.value.name : result.problems.join("; "), "Prune - old");
  });

  it("asks as free text a question whose options do not fit a tab", () => {
    // Arrange
    const answer = specWithOptions(["No", "y".repeat(61)]);

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertFirstOptions(result, []);
  });

  it("reads options given as plain strings as labels without description", () => {
    // Arrange
    const answer = specWithOptions(["No", "Yes"]);

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertFirstOptions(result, [{ label: "No", description: "" }, { label: "Yes", description: "" }]);
  });

  it("cuts a topic over 12 characters instead of refusing the answer", () => {
    // Arrange
    const answer = specWithTopic("Pinned entries");

    // Act
    const result = checkSpecAnswer(answer);

    // Assert
    assertFirstTopic(result, "Pinned entri");
  });

  for (const c of LONG_NAME_CASES) {
    it(`cuts ${c.name} over 80 characters at a word instead of refusing the answer`, () => {
      // Arrange
      const answer = c.answer();

      // Act
      const result = checkSpecAnswer(answer);

      // Assert
      assertNamed(result, c.nameOf, c.expected);
    });
  }
});

describe("renderSpec", () => {
  it("renders a file /dev-plan reads back: title, ids, statements, open questions and decisions", () => {
    // Arrange
    const input = { code: "prune", answer: validSpec(), open: [OPEN_Q2], decisions: [DECIDED_Q1] };

    // Act
    const text = renderSpec(input);

    // Assert
    const parsed = parsePlanSource(text, "spec");
    deepStrictEqual(parsed.problems, []);
    strictEqual(parsed.code, "prune");
    strictEqual(parsed.name, "Prune old memory entries");
    deepStrictEqual(parsed.ids.map((i) => [i.id, i.statement]), SPEC_IDS);
    strictEqual(parsed.blocking.length, 1);
    deepStrictEqual(parseOpenQuestions(text).map((q) => [q.id, q.topic, q.options]), [["Q2", OPEN_Q2.topic, OPEN_Q2.options]]);
    deepStrictEqual(parseDecisions(text).map((d) => d.answer), ["Refuse"]);
    ok(text.includes("## 12. Open questions") && text.includes("## 13. Decisions"));
    ok(!text.includes("## 6. Data"), "an empty section is left out");
  });
});
