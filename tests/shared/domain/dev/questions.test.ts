// The open questions and decisions of a spec or brief: rows written and read back, the options cell, the numbering
// after every used id, a decided question never asked again, the sections rewritten in place, the review rows, the
// tabs of the form.
// Run:  node --test tests/shared/domain/dev/questions.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import {
  addedQuestions, askingOrder, decide, draftQuestionProblems, foldQuestion, formQuestions, numberQuestions, optionsCell, parseDecisions,
  parseOpenQuestions, parseOptionsCell, questionRow, reviewDrafts, saysNotKnown, tidyOptions, tidyTopic, withQuestionSections,
} from "../../../../src/shared/domain/dev/questions.ts";
import { blockingRows } from "../../../../src/shared/domain/dev/spec-format.ts";
import {
  ADDED_QUESTIONS, ANSWER_CUT_IN_A_CHARACTER, CONTEXT_ONLY, KNOWN_ANSWERS, NOT_KNOWN_ANSWER_CASES, DRAFTS, FULL_WIDTH_QUESTION, H, HAND_EDITED_OPTIONS, HAND_WRITTEN_ROWS, OLDER_ROWS, ONE_PROBLEM_DRAFTS, Q1, Q1_Q2_TABS, Q2, REPEATED_IDS, RETOUCHED_Q1, REVIEW_CHOICE_ROW, REVIEW_ROWS, REVIEW_TARGET_CASES,
  TIDY_OPTIONS, TIDY_TOPIC, UNDESCRIBED_FIRST, draft, option, rewrittenSections, writtenSections,
} from "./questions.fixtures.ts";
import { assertRewrittenInPlace } from "./questions.assertions.ts";

describe("questions — rows", () => {
  it("writes the options described, the recommended first, an option without description its label alone", () => {
    // Arrange
    const options = Q1.options;

    // Act
    const cell = optionsCell(options);

    // Assert
    strictEqual(cell, "1. Refuse — the command stops and names the flag (recommended); 2. 90 days");
  });

  it("reads the options back with their descriptions", () => {
    // Arrange
    const cell = "1. Refuse — the command stops and names the flag (recommended); 2. 90 days";

    // Act
    const options = parseOptionsCell(cell);

    // Assert
    deepStrictEqual(options, Q1.options);
  });

  it("reads an options cell written before descriptions as labels alone", () => {
    // Arrange
    const cell = "1. Refuse (recommended); 2. 90 days";

    // Act
    const options = parseOptionsCell(cell);

    // Assert
    deepStrictEqual(options, [option("Refuse"), option("90 days")]);
  });

  it("drops an option to leave the question open from a hand-edited cell", () => {
    // Arrange
    const cell = "1. Refuse (recommended); 2. 90 days; 3. Leave it open";

    // Act
    const options = parseOptionsCell(cell);

    // Assert
    deepStrictEqual(options, [option("Refuse"), option("90 days")]);
  });

  for (const c of HAND_EDITED_OPTIONS) {
    it(c.name, () => {
      // Arrange
      const { cell } = c;

      // Act
      const options = parseOptionsCell(cell);

      // Assert
      deepStrictEqual(options, c.expected);
    });
  }

  it("writes the topic in its own column, after the severity", () => {
    // Arrange
    const q = { ...Q2, topic: "Pinned" };

    // Act
    const row = questionRow(q);

    // Assert
    strictEqual(row, "| Q2 | Blocking | Pinned | Prune a pinned entry? | — | — |");
  });

  it("reads a table written before the Topic column, the topic empty", () => {
    // Arrange
    const text = OLDER_ROWS;

    // Act
    const questions = parseOpenQuestions(text);

    // Assert
    deepStrictEqual(questions, [{ id: "Q1", severity: "Major", topic: "", question: "A?", impact: "x", options: [option("Yes"), option("No")] }]);
  });

  it("reads no options from a hand-written cell", () => {
    // Arrange
    const cell = "refuse / 90 days";

    // Act
    const options = parseOptionsCell(cell);

    // Assert
    deepStrictEqual(options, [], "a hand-written cell gives no options");
  });

  it("round-trips the open questions, which /dev-plan's gate reads", () => {
    // Arrange
    const text = writtenSections();

    // Act
    const questions = parseOpenQuestions(text);

    // Assert
    deepStrictEqual(questions, [Q1, Q2]);
  });

  it("round-trips the decisions", () => {
    // Arrange
    const text = writtenSections();

    // Act
    const decisions = parseDecisions(text);

    // Assert
    deepStrictEqual(decisions, [{ id: "Q1", question: Q1.question, answer: "Refuse", date: "2026-10-24" }]);
  });

  it("leaves /dev-plan's gate the one Blocking question to read", () => {
    // Arrange
    const text = writtenSections();

    // Act
    const rows = blockingRows(text);

    // Assert
    strictEqual(rows.length, 1);
  });

  it("rewrites the sections where they stood and drops an empty one", () => {
    // Arrange
    const before = withQuestionSections(CONTEXT_ONLY, [Q1], [], H) + "\n## 14. After\n\nA.\n";

    // Act
    const after = withQuestionSections(before, [], [decide(Q1, "a | b\nc", "2026-10-24")], H);

    // Assert
    assertRewrittenInPlace(after);
  });

  it("folds a question ending in a full-width mark as the same question ending in '?'", () => {
    // Arrange
    const fullWidth = "Is a pinned entry pruned？";

    // Act
    const folded = foldQuestion(fullWidth);

    // Assert
    strictEqual(folded, foldQuestion("Is a pinned entry pruned?"));
  });

  it("cuts a long answer to 300 characters, the ellipsis included", () => {
    // Arrange
    const answer = "a".repeat(400);

    // Act
    const decision = decide(Q1, answer, "2026-10-24");

    // Assert
    deepStrictEqual([decision.answer.length, decision.answer.endsWith("…")], [300, true]);
  });

  it("cuts a long answer without splitting a character", () => {
    // Arrange
    const { answer } = ANSWER_CUT_IN_A_CHARACTER;

    // Act
    const decision = decide(Q1, answer, "2026-10-24");

    // Assert
    strictEqual(decision.answer, ANSWER_CUT_IN_A_CHARACTER.expected);
  });

  it("fits an answer in its cell", () => {
    // Arrange
    const after = rewrittenSections();

    // Act
    const decisions = parseDecisions(after);

    // Assert
    strictEqual(decisions[0].answer, "a / b c", "an answer fits its cell");
  });

  it("numbers a hand-written row without an id after the others", () => {
    // Arrange
    const text = HAND_WRITTEN_ROWS;

    // Act
    const questions = parseOpenQuestions(text, ["Q5"]);

    // Assert
    deepStrictEqual(questions.map((q) => [q.id, q.severity]), [["Q3", "Major"], ["Q6", "Blocking"]]);
  });

  for (const c of REPEATED_IDS) {
    it(c.name, () => {
      // Arrange
      const { text, taken } = c;

      // Act
      const questions = parseOpenQuestions(text, taken);

      // Assert
      deepStrictEqual(questions.map((q) => q.id), c.expected);
    });
  }
});

describe("questions — drafts", () => {
  it("numbers after decided and kept ids, dropping what a decision settled or a kept row asks", () => {
    // Arrange
    const decided = [decide(Q1, "Refuse", "d")];

    // Act
    const out = numberQuestions(DRAFTS, decided, [Q2]);

    // Assert
    deepStrictEqual(out.map((q) => q.id), ["Q2", "Q3"]);
    strictEqual(out[1].question, "Show what is removed?");
  });

  it("keeps the id of a kept question a draft only retouches, without adding it again", () => {
    // Arrange
    const drafts = [draft({ question: RETOUCHED_Q1 })];

    // Act
    const out = numberQuestions(drafts, [], [Q1]);

    // Assert
    deepStrictEqual(out, [Q1]);
  });

  it("asks Blocking first", () => {
    // Arrange
    const questions = [Q1, Q2];

    // Act
    const order = askingOrder(questions);

    // Assert
    deepStrictEqual(order.map((q) => q.id), ["Q2", "Q1"]);
  });

  it("finds no problem in a sound draft", () => {
    // Arrange
    const sound = draft();

    // Act
    const problems = draftQuestionProblems(sound, 1);

    // Assert
    deepStrictEqual(problems, []);
  });

  it("finds no problem in a draft question closed by a full-width question mark", () => {
    // Arrange
    const asked = draft({ question: FULL_WIDTH_QUESTION });

    // Act
    const problems = draftQuestionProblems(asked, 1);

    // Assert
    deepStrictEqual(problems, []);
  });

  it("finds the bad severity and the missing question mark in a draft", () => {
    // Arrange
    const bad = draft({ severity: "Minor", question: "No mark" });

    // Act
    const problems = draftQuestionProblems(bad, 1);

    // Assert
    strictEqual(problems.length, 2, problems.join("; "));
  });

  for (const c of ONE_PROBLEM_DRAFTS) {
    it(c.name, () => {
      // Arrange
      const { draft: drafted } = c;

      // Act
      const problems = draftQuestionProblems(drafted, 1);

      // Assert
      strictEqual(problems.length, 1, problems.join("; "));
    });
  }

  it("turns review rows into questions without options, the target in front", () => {
    // Arrange
    const rows = REVIEW_ROWS;

    // Act
    const drafts = reviewDrafts(rows, "spec");

    // Assert
    deepStrictEqual(drafts.map((d) => [d.question, d.impact, d.options.length]), [["UC-01: Is it told?", "review, § 4", 0], ["Whole?", "review, § 2", 0]]);
  });

  it("turns a review row that is a choice into a question with its topic and options, the recommended first", () => {
    // Arrange
    const rows = [REVIEW_CHOICE_ROW];

    // Act
    const drafts = reviewDrafts(rows, "spec");

    // Assert
    deepStrictEqual(drafts.map((d) => [d.topic, d.options]), [["Currency", REVIEW_CHOICE_ROW.options]]);
  });

  for (const c of REVIEW_TARGET_CASES) {
    it(c.name, () => {
      // Arrange
      const rows = [{ ...REVIEW_CHOICE_ROW, target: "UC-02", question: c.question }];

      // Act
      const drafts = reviewDrafts(rows, "spec");

      // Assert
      strictEqual(drafts[0].question, c.expected);
    });
  }
});

describe("tidyOptions", () => {
  for (const c of TIDY_OPTIONS) {
    it(c.name, () => {
      // Arrange
      const { options } = c;

      // Act
      const tidy = tidyOptions(options);

      // Assert
      deepStrictEqual(tidy, c.expected);
    });
  }
});

describe("tidyTopic", () => {
  for (const c of TIDY_TOPIC) {
    it(c.name, () => {
      // Arrange
      const { topic } = c;

      // Act
      const tidy = tidyTopic(topic);

      // Assert
      strictEqual(tidy, c.expected);
    });
  }
});

describe("formQuestions", () => {
  it("labels each tab by its topic or its id, the impact under the prompt, the first option recommended", () => {
    // Arrange
    const questions = [Q1, Q2];

    // Act
    const tabs = formQuestions(questions);

    // Assert
    deepStrictEqual(tabs, Q1_Q2_TABS);
  });

  it("leaves a recommended option without description its label alone", () => {
    // Arrange
    const questions = [UNDESCRIBED_FIRST];

    // Act
    const tabs = formQuestions(questions);

    // Assert
    deepStrictEqual(tabs[0].options, [{ label: "Refuse" }, { label: "90 days", description: "a window" }]);
  });
});

describe("addedQuestions", () => {
  for (const c of ADDED_QUESTIONS) {
    it(c.name, () => {
      // Arrange
      const { before, after } = c;

      // Act
      const added = addedQuestions(before, after);

      // Assert
      deepStrictEqual(added.map((q) => q.id), c.expected);
    });
  }
});

describe("saysNotKnown", () => {
  for (const answer of NOT_KNOWN_ANSWER_CASES) {
    it(`reads "${answer}" as not knowing`, () => {
      // Arrange
      const typed = answer;

      // Act
      const notKnown = saysNotKnown(typed);

      // Assert
      strictEqual(notKnown, true);
    });
  }

  for (const answer of KNOWN_ANSWERS) {
    it(`reads "${answer}" as an answer`, () => {
      // Arrange
      const typed = answer;

      // Act
      const notKnown = saysNotKnown(typed);

      // Assert
      strictEqual(notKnown, false);
    });
  }
});
