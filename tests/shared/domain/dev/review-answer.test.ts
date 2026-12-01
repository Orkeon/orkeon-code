// The reviewer's JSON answer: its schema and every problem the check names. Run:
//   node --test tests/shared/domain/dev/review-answer.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { MAX_REVIEW_ROWS, REVIEW_ANSWER_SCHEMA, checkReviewAnswer, reviewChecks } from "../../../../src/shared/domain/dev/review-answer.ts";
import {
  answer, BACKSLASHED_ROW, CHOICE_OPTIONS, CHOICE_ROW, BAD_QUESTIONS, CITING_EVIDENCE, CTX, distinctRows, FULL_WIDTH_QUESTION, PIPED_ROW, problemsOf, QUALIFIED_TARGETS,
  REFUSED_QUESTION, REPEATED_ROWS, row,
} from "./review-answer.fixtures.ts";
import type { SchemaShape } from "./review-answer.fixtures.ts";

describe("REVIEW_ANSWER_SCHEMA", () => {
  it("requires the verdict and the rows, and every field of a row", () => {
    // Arrange
    const shape = REVIEW_ANSWER_SCHEMA;

    // Act
    const schema = shape as SchemaShape;

    // Assert
    deepStrictEqual(schema.required, ["verdict", "rows"]);
    deepStrictEqual(schema.properties.verdict.enum, ["CLEAR", "GAPS"]);
    deepStrictEqual(schema.properties.rows.items.required, ["severity", "question", "evidence", "target", "topic", "options"]);
    deepStrictEqual(schema.properties.rows.items.properties.severity.enum, ["Blocking", "Major"]);
  });
});

describe("checkReviewAnswer", () => {
  it("accepts a well-formed answer, trimmed", () => {
    // Arrange
    const value = answer({
      rows: [row({ question: "  Does the refund keep the original currency? ", evidence: " src/pay/Refund.ts:14\n", target: " F1 " })],
    });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    deepStrictEqual(checked, {
      ok: true,
      value: { verdict: "GAPS", rows: [{ severity: "Major", question: "Does the refund keep the original currency?", evidence: "src/pay/Refund.ts:14", target: "F1", topic: "", options: [] }] },
    });
  });

  it("keeps the options of a row that is a choice, tidied as a draft question's, the recommended first", () => {
    // Arrange
    const value = answer({ rows: [CHOICE_ROW] });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    deepStrictEqual(checked.ok ? checked.value.rows.map((r) => [r.topic, r.options]) : checked.problems, [["Currency", CHOICE_OPTIONS]]);
  });

  it("keeps no option for a row that offers a single one: it is asked as free text", () => {
    // Arrange
    const value = answer({ rows: [row({ options: [{ label: "Original", description: "" }] })] });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    deepStrictEqual(checked.ok ? checked.value.rows[0].options : checked.problems, []);
  });

  it("accepts a question closed by a full-width question mark", () => {
    // Arrange
    const value = answer({ rows: [row({ question: FULL_WIDTH_QUESTION })] });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    strictEqual(checked.ok, true, JSON.stringify(checked));
  });

  it("accepts CLEAR with no row", () => {
    // Arrange
    const value = { verdict: "CLEAR", rows: [] };

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    deepStrictEqual(checked, { ok: true, value: { verdict: "CLEAR", rows: [] } });
  });

  for (const value of ["CLEAR", null]) {
    it(`refuses what is not an object: ${JSON.stringify(value)}`, () => {
      // Arrange
      const candidate = value;

      // Act
      const problems = problemsOf(candidate);

      // Assert
      deepStrictEqual(problems, ["the answer is not an object"]);
    });
  }

  it("refuses rows that are not a list", () => {
    // Arrange
    const value = { verdict: "CLEAR", rows: "none" };

    // Act
    const problems = problemsOf(value);

    // Assert
    deepStrictEqual(problems, ["rows must be a list"]);
  });

  it("verdict must be CLEAR or GAPS", () => {
    // Arrange
    const value = answer({ verdict: "VALID" });

    // Act
    const problems = problemsOf(value);

    // Assert
    deepStrictEqual(problems, ["verdict must be CLEAR or GAPS"]);
  });

  it("takes the verdict from the rows: GAPS with one, whatever word was copied", () => {
    // Arrange
    const value = answer({ verdict: "CLEAR" });

    // Act
    const withRows = checkReviewAnswer(value, CTX);

    // Assert
    ok(withRows.ok && withRows.value.verdict === "GAPS" && withRows.value.rows.length > 0);
  });

  it("takes the verdict from the rows: CLEAR with none, whatever word was copied", () => {
    // Arrange
    const value = { verdict: "GAPS", rows: [] };

    // Act
    const none = checkReviewAnswer(value, CTX);

    // Assert
    deepStrictEqual(none, { ok: true, value: { verdict: "CLEAR", rows: [] } });
  });

  it("at most 12 rows: refuses 13", () => {
    // Arrange
    const rows = distinctRows(MAX_REVIEW_ROWS + 1);

    // Act
    const problems = problemsOf(answer({ rows }));

    // Assert
    deepStrictEqual(problems, ["at most 12 rows, not 13"]);
  });

  it("at most 12 rows: accepts 12", () => {
    // Arrange
    const rows = distinctRows(MAX_REVIEW_ROWS);

    // Act
    const checked = checkReviewAnswer(answer({ rows }), CTX);

    // Assert
    ok(checked.ok);
  });

  it("severity is Blocking or Major, never Minor", () => {
    // Arrange
    const value = answer({ rows: [row({ severity: "Minor" })] });

    // Act
    const problems = problemsOf(value);

    // Assert
    deepStrictEqual(problems, ["row 1: severity must be Blocking or Major"]);
  });

  it("severity Blocking is accepted", () => {
    // Arrange
    const value = answer({ rows: [row({ severity: "Blocking" })] });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    ok(checked.ok);
  });

  for (const c of BAD_QUESTIONS) {
    it(`the question is one closed question ending with a question mark: ${c.fault}`, () => {
      // Arrange
      const value = answer({ rows: [row({ question: c.question })] });

      // Act
      const problems = problemsOf(value);

      // Assert
      deepStrictEqual(problems, [`${REFUSED_QUESTION} (${c.fault})`], JSON.stringify(c.question));
    });
  }

  it("the question may take 300 characters", () => {
    // Arrange
    const value = answer({ rows: [row({ question: `${"a".repeat(299)}?` })] });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    ok(checked.ok);
  });

  for (const evidence of ["", "   "]) {
    it(`refuses empty evidence: ${JSON.stringify(evidence)}`, () => {
      // Arrange
      const value = answer({ rows: [row({ evidence })] });

      // Act
      const problems = problemsOf(value);

      // Assert
      deepStrictEqual(problems, ["row 1: evidence is empty"], JSON.stringify(evidence));
    });
  }

  it("fits a question and its evidence in a table cell: a `|` escaped, a line break a space, never a refusal", () => {
    // Arrange
    const value = answer({ rows: [PIPED_ROW] });

    // Act
    const out = checkReviewAnswer(value, CTX);

    // Assert
    ok(out.ok);
    strictEqual(out.ok && out.value.rows[0].evidence, "src/a.ts:3 \\| src/b.ts:4 and `## Design` row `Rounding \\| none`");
    strictEqual(out.ok && out.value.rows[0].question, "Is it A \\| B? Or C?");
  });

  it("escapes a backslash before the `|`, so that it cannot undo the pipe's escape", () => {
    // Arrange
    const value = answer({ rows: [BACKSLASHED_ROW] });

    // Act
    const out = checkReviewAnswer(value, CTX);

    // Assert
    strictEqual(out.ok && out.value.rows[0].evidence, "src\\\\a.ts:3 \\\\\\| a Windows path `C:\\\\x`");
  });

  for (const evidence of CITING_EVIDENCE) {
    it(`evidence cites a path:line, a section (§ n, § heading) or a heading of the plan: ${evidence}`, () => {
      // Arrange
      const value = answer({ rows: [row({ evidence })] });

      // Act
      const checked = checkReviewAnswer(value, CTX);

      // Assert
      ok(checked.ok, evidence);
    });
  }

  it("refuses evidence that cites nothing", () => {
    // Arrange
    const value = answer({ rows: [row({ evidence: "the plan, somewhere" })] });

    // Act
    const problems = problemsOf(value);

    // Assert
    deepStrictEqual(problems, ["row 1: evidence cites no path:line, § section or heading"]);
  });

  it("keeps evidence that cites nothing when the context keeps uncited rows, marked (no citation)", () => {
    // Arrange
    const value = answer({ rows: [row({ evidence: "the plan, somewhere" })] });

    // Act
    const checked = checkReviewAnswer(value, { ...CTX, uncitedKept: true });

    // Assert
    deepStrictEqual(checked.ok ? checked.value.rows.map((r) => r.evidence) : checked.problems, ["the plan, somewhere (no citation)"]);
  });

  it("reviewChecks: the first check refuses an uncited row", () => {
    // Arrange
    const value = answer({ rows: [row({ evidence: "the plan, somewhere" })] });

    // Act
    const checked = reviewChecks(CTX.targets).check(value);

    // Assert
    deepStrictEqual(checked.ok ? [] : checked.problems, ["row 1: evidence cites no path:line, § section or heading"]);
  });

  it("reviewChecks: the last check keeps an uncited row, marked", () => {
    // Arrange
    const value = answer({ rows: [row({ evidence: "the plan, somewhere" })] });

    // Act
    const checked = reviewChecks(CTX.targets).lastCheck(value);

    // Assert
    deepStrictEqual(checked.ok ? checked.value.rows.map((r) => r.evidence) : checked.problems, ["the plan, somewhere (no citation)"]);
  });

  it("target is one the caller names: refuses another", () => {
    // Arrange
    const value = answer({ rows: [row({ target: "F4" })] });

    // Act
    const problems = problemsOf(value);

    // Assert
    deepStrictEqual(problems, ["row 1: target 'F4' is not one of plan, F1…F3"]);
  });

  for (const c of QUALIFIED_TARGETS.filter((q) => q.id !== undefined)) {
    it(`target with a qualifier: ${c.name}`, () => {
      // Arrange
      const value = answer({ rows: [row({ target: c.target })] });

      // Act
      const checked = checkReviewAnswer(value, { targets: c.targets });

      // Assert
      ok(checked.ok, JSON.stringify(checked));
      strictEqual(checked.value.rows[0].target, c.id);
    });
  }

  for (const c of QUALIFIED_TARGETS.filter((q) => q.problem !== undefined)) {
    it(`target with a qualifier: ${c.name}`, () => {
      // Arrange
      const value = answer({ rows: [row({ target: c.target })] });

      // Act
      const checked = checkReviewAnswer(value, { targets: c.targets });

      // Assert
      deepStrictEqual(checked.ok ? [] : checked.problems, [c.problem]);
    });
  }

  it("target is one the caller names: accepts plan", () => {
    // Arrange
    const value = answer({ rows: [row({ target: "plan" })] });

    // Act
    const checked = checkReviewAnswer(value, CTX);

    // Assert
    ok(checked.ok);
  });

  it("a question asked twice, folding case and spaces, repeats the first row", () => {
    // Arrange
    const rows = REPEATED_ROWS;

    // Act
    const problems = problemsOf(answer({ rows }));

    // Assert
    deepStrictEqual(problems, ["row 3: repeats row 1"]);
  });

  it("names every problem of every row", () => {
    // Arrange
    const value = answer({ rows: [row(), row({ severity: "Minor", question: "No.", target: "x" })] });

    // Act
    const problems = problemsOf(value);

    // Assert
    deepStrictEqual(problems, [
      "row 2: severity must be Blocking or Major",
      "row 2: the question must be one closed question ending with a question mark (it does not end with a question mark)",
      "row 2: target 'x' is not one of plan, F1…F3",
    ]);
  });
});
