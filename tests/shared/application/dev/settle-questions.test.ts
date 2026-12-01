// settleQuestions and questionRound over a scripted HumanInput: the questions asked in forms of at most four tabs,
// Blocking first, the file saved after each form that decided, a tab left unanswered keeping its row, nobody
// answering stopping at once, and the fold after a round (its failure keeping the decisions).
// Run:  node --test tests/shared/application/dev/settle-questions.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { parseDecisions } from "../../../../src/shared/domain/dev/questions.ts";
import { answerText, settleQuestions } from "../../../../src/shared/application/dev/settle-questions.ts";
import type { SettleDeps } from "../../../../src/shared/application/dev/settle-questions.ts";
import { MAX_ADDED_ASKS, questionRound } from "../../../../src/shared/application/dev/question-round.ts";
import type { RoundDeps } from "../../../../src/shared/application/dev/question-round.ts";
import { formNotShown } from "../../../../src/shared/application/dev/messages.ts";
import { LEFT_OPEN } from "../../../support/doubles/fake-human-input.ts";
import {
  ANSWER_TEXTS, FIVE, Q_NOT_SURE, FORM_COUNTS, addingFold, answeringAll, failingForm, loggingSave, person, Q1, Q2, Q3, questions, ROUND_HEADINGS, roundStart,
} from "./settle-questions.fixtures.ts";

describe("settleQuestions", () => {
  it("asks Blocking first in one form, saves once after it, keeps a tab left open", async () => {
    // Arrange
    const log: string[] = [];
    const deps: SettleDeps = { human: person(["free answer", LEFT_OPEN, "Y"], log), today: "2026-10-24", save: loggingSave(log) };

    // Act
    const out = await settleQuestions("dev-spec x", [Q1, Q2, Q3], [], deps);

    // Assert
    deepStrictEqual(log, ["ask Q2", "ask Q1", "ask Q3", "save Q1 / Q2,Q3"]);
    deepStrictEqual(out.open.map((q) => q.id), ["Q1"]);
    deepStrictEqual(out.made.map((d) => [d.id, d.answer]), [["Q2", "free answer"], ["Q3", "Y"]]);
    strictEqual(out.blocked, false);
  });

  it("asks at most four tabs a form, saving after each form that decided", async () => {
    // Arrange
    const log: string[] = [];
    const deps: SettleDeps = { human: person(["Yes", "No", "Yes", "No", "Yes"], log), today: "d", save: loggingSave(log) };

    // Act
    await settleQuestions("x", FIVE, [], deps);

    // Assert
    deepStrictEqual(log, ["ask Q11", "ask Q12", "ask Q13", "ask Q14", "save Q15 / Q11,Q12,Q13,Q14", "ask Q15", "save  / Q11,Q12,Q13,Q14,Q15"]);
  });

  it("titles the form with the label and describes the options of each tab", async () => {
    // Arrange
    const human = person(["Yes"], []);
    const deps: SettleDeps = { human, today: "d", save: async () => {} };

    // Act
    await settleQuestions("dev-spec x", [Q1], [], deps);

    // Assert
    deepStrictEqual(human.forms.map((f) => [f.title, f.questions[0].header, f.questions[0].options]), [
      ["dev-spec x", "Scope", [{ label: "Yes", description: "keep it" }, { label: "No" }]],
    ]);
  });

  it("records every label picked in the options' order, joined by commas", async () => {
    // Arrange
    const deps: SettleDeps = { human: person([["Y", "X"]], []), today: "d", save: async () => {} };

    // Act
    const out = await settleQuestions("x", [Q3], [], deps);

    // Assert
    deepStrictEqual(out.made.map((d) => d.answer), ["X, Y"]);
  });

  it("records a picked option with its description", async () => {
    // Arrange
    const deps: SettleDeps = { human: person([["Yes"]], []), today: "d", save: async () => {} };

    // Act
    const out = await settleQuestions("x", [Q1], [], deps);

    // Assert
    deepStrictEqual(out.made.map((d) => d.answer), ["Yes — keep it"]);
  });

  it("records a free answer equal to a label as the person typed it", async () => {
    // Arrange
    const deps: SettleDeps = { human: person(["Yes"], []), today: "d", save: async () => {} };

    // Act
    const out = await settleQuestions("x", [Q1], [], deps);

    // Assert
    deepStrictEqual(out.made.map((d) => d.answer), ["Yes"]);
  });

  for (const c of FORM_COUNTS) {
    it(`asks ${c.questions} questions in ${c.forms} forms`, async () => {
      // Arrange
      const human = answeringAll();
      const deps: SettleDeps = { human, today: "d", save: async () => {} };

      // Act
      await settleQuestions("x", questions(c.questions), [], deps);

      // Assert
      strictEqual(human.forms.length, c.forms);
    });
  }

  it("keeps the first form's decisions saved when nobody answers the second", async () => {
    // Arrange
    const log: string[] = [];
    const deps: SettleDeps = { human: person(["Yes", "No", "Yes", "No", null], log), today: "d", save: loggingSave(log) };

    // Act
    const out = await settleQuestions("x", FIVE, [], deps);

    // Assert
    deepStrictEqual(log.filter((l) => l.startsWith("save")), ["save Q15 / Q11,Q12,Q13,Q14"]);
    deepStrictEqual([out.blocked, out.decisions.map((d) => d.id), out.open.map((q) => q.id)], [true, ["Q11", "Q12", "Q13", "Q14"], ["Q15"]]);
  });

  it("says why a form could not be shown", async () => {
    // Arrange
    const deps: SettleDeps = { human: failingForm("no tty"), today: "d", save: async () => {} };

    // Act
    const out = await settleQuestions("x", [Q1], [], deps);

    // Assert
    deepStrictEqual([out.blocked, out.reason], [true, "no tty"]);
  });

  it("goes on to the next form when every tab of a form is left open, its questions kept", async () => {
    // Arrange
    const log: string[] = [];
    const script = [LEFT_OPEN, LEFT_OPEN, LEFT_OPEN, LEFT_OPEN, "No"];
    const deps: SettleDeps = { human: person(script, log), today: "d", save: loggingSave(log) };

    // Act
    const out = await settleQuestions("x", FIVE, [], deps);

    // Assert
    deepStrictEqual(log, ["ask Q11", "ask Q12", "ask Q13", "ask Q14", "ask Q15", "save Q11,Q12,Q13,Q14 / Q15"]);
    deepStrictEqual([out.open.map((q) => q.id), out.blocked], [["Q11", "Q12", "Q13", "Q14"], false]);
  });

  it("stops at once when nobody answers, deciding nothing", async () => {
    // Arrange
    const log: string[] = [];
    const deps: SettleDeps = { human: person([null], log), today: "d", save: async () => { log.push("save"); } };

    // Act
    const out = await settleQuestions("x", [Q1, Q2], [], deps);

    // Assert
    deepStrictEqual(log, ["ask Q2"]);
    strictEqual(out.blocked, true);
    deepStrictEqual(out.open.map((q) => q.id), ["Q1", "Q2"]);
  });
});

describe("questionRound", () => {
  it("writes each answer in the file, then folds once", async () => {
    // Arrange
    const writes: string[] = [];
    const deps: RoundDeps = {
      human: person([["Yes"]], []), today: "d", label: "x", headings: ROUND_HEADINGS,
      write: async (t) => { writes.push(t); },
      fold: async (st, fresh) => ({ ok: true, text: `${st.text}folded ${fresh.length}\n`, open: [] }),
    };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    strictEqual(writes.length, 2);
    deepStrictEqual(parseDecisions(writes[0]).map((d) => d.answer), ["Yes — keep it"]);
    ok(writes[1].endsWith("folded 1\n"), writes[1]);
    strictEqual(out.state.text, writes[1]);
  });

  it("keeps the decisions when the fold fails, and says so", async () => {
    // Arrange
    const writes: string[] = [];
    const deps: RoundDeps = {
      human: person(["No"], []), today: "d", label: "x", headings: ROUND_HEADINGS,
      write: async (t) => { writes.push(t); },
      fold: async () => ({ ok: false, problems: ["refused"] }),
    };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    strictEqual(writes.length, 1);
    ok(out.warnings[0].includes("they are recorded under Decisions"), out.warnings[0]);
    deepStrictEqual(out.state.decisions.map((d) => d.answer), ["No"]);
  });

  it("warns that the form could not be shown, with the reason", async () => {
    // Arrange
    const deps: RoundDeps = {
      human: failingForm("no tty"), today: "d", label: "x", headings: ROUND_HEADINGS, write: async () => {},
      fold: async () => ({ ok: false, problems: ["refused"] }),
    };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    deepStrictEqual([out.blocked, out.warnings], [true, [formNotShown("no tty")]]);
  });

  it("stops quietly when nobody answers and the runtime gives no reason", async () => {
    // Arrange
    const deps: RoundDeps = {
      human: person([null], []), today: "d", label: "x", headings: ROUND_HEADINGS, write: async () => {},
      fold: async () => ({ ok: false, problems: ["refused"] }),
    };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    deepStrictEqual([out.blocked, out.warnings], [true, []]);
  });

  it("records the answers and folds nothing when the caller gives no fold", async () => {
    // Arrange
    const writes: string[] = [];
    const deps: RoundDeps = {
      human: person(["No"], []), today: "d", label: "x", headings: ROUND_HEADINGS, write: async (t) => { writes.push(t); },
    };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    deepStrictEqual([writes, out.warnings, out.state.decisions.map((d) => d.answer)], [[out.state.text], [], ["No"]]);
  });
});

describe("questionRound — a question the fold adds", () => {
  it("asks a question the fold added, then folds its answer", async () => {
    // Arrange
    const log: string[] = [];
    const fold = addingFold(1);
    const deps: RoundDeps = { human: person([["Yes"], "free"], log), today: "d", label: "x", headings: ROUND_HEADINGS, write: async () => {}, fold: fold.fold };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    deepStrictEqual([log, fold.fresh, out.made.map((d) => d.id), out.state.open], [["ask Q1", "ask Q9"], [["Q1"], ["Q9"]], ["Q1", "Q9"], []]);
  });

  it("asks only the added question in a round limited to some questions", async () => {
    // Arrange
    const log: string[] = [];
    const start = { ...roundStart(), open: [Q1, Q3] };
    const deps: RoundDeps = { human: person([["Yes"], "free"], log), today: "d", label: "x", headings: ROUND_HEADINGS, write: async () => {}, fold: addingFold(1).fold };

    // Act
    await questionRound(start, deps, (q) => q.id === "Q1");

    // Assert
    deepStrictEqual(log, ["ask Q1", "ask Q9"]);
  });

  it(`stops asking after ${MAX_ADDED_ASKS} folds that each added a question, the last one left open`, async () => {
    // Arrange
    const log: string[] = [];
    const human = answeringAll();
    human.onAsk = (q) => log.push(q.prompt.split(" ")[0]);
    const deps: RoundDeps = { human, today: "d", label: "x", headings: ROUND_HEADINGS, write: async () => {}, fold: addingFold(10).fold };

    // Act
    const out = await questionRound(roundStart(), deps);

    // Assert
    deepStrictEqual([log, out.state.open.map((q) => q.id)], [["Q1", "Q9", "Q10"], ["Q11"]]);
  });

  it("asks no added question when nobody answered", async () => {
    // Arrange
    const log: string[] = [];
    const start = { ...roundStart(), open: [...FIVE] };
    const deps: RoundDeps = { human: person(["Yes", "Yes", "Yes", "Yes", null], log), today: "d", label: "x", headings: ROUND_HEADINGS, write: async () => {}, fold: addingFold(1).fold };

    // Act
    const out = await questionRound(start, deps);

    // Assert
    deepStrictEqual([out.blocked, log.length, out.state.open.map((q) => q.id)], [true, 5, ["Q15", "Q9"]]);
  });
});

describe("answerText", () => {
  for (const c of ANSWER_TEXTS) {
    it(c.name, () => {
      // Arrange
      const { answer } = c;

      // Act
      const text = answerText(Q1, answer);

      // Assert
      strictEqual(text, c.expected);
    });
  }
});

describe("settleQuestions — a free answer of not knowing", () => {
  it("keeps the question open on a free answer that only says the person does not know", async () => {
    // Arrange
    const deps: SettleDeps = { human: person(["je sais pas", "Refuse"], []), today: "d", save: async () => {} };

    // Act
    const out = await settleQuestions("x", [Q1, Q3], [], deps);

    // Assert
    deepStrictEqual([out.open.map((q) => q.id), out.made.map((d) => [d.id, d.answer])], [["Q1"], [["Q3", "Refuse"]]]);
  });

  it("records a free answer that only starts by not knowing", async () => {
    // Arrange
    const deps: SettleDeps = { human: person(["je sais pas, plutôt X"], []), today: "d", save: async () => {} };

    // Act
    const out = await settleQuestions("x", [Q1], [], deps);

    // Assert
    deepStrictEqual(out.made.map((d) => d.answer), ["je sais pas, plutôt X"]);
  });

  it("records a picked option whose label reads as not knowing", async () => {
    // Arrange
    const pick = { values: ["Not sure"] };

    // Act
    const text = answerText(Q_NOT_SURE, pick);

    // Assert
    strictEqual(text, "Not sure");
  });
});
