// The questions and the scripted person settleQuestions and questionRound are tested with.
import { FakeHumanInput } from "../../../support/doubles/fake-human-input.ts";
import type { Decision, Question } from "../../../../src/shared/domain/dev/questions.ts";
import type { Folded, RoundState } from "../../../../src/shared/application/dev/question-round.ts";
import type { FormAnswer } from "../../../../src/shared/application/ports.ts";

const yesNo = [{ label: "Yes", description: "keep it" }, { label: "No", description: "" }];

export const Q1: Question = { id: "Q1", severity: "Major", topic: "Scope", question: "A?", impact: "", options: yesNo };
export const Q2: Question = { id: "Q2", severity: "Blocking", topic: "", question: "B?", impact: "", options: [] };
export const Q3: Question = {
  id: "Q3", severity: "Major", topic: "", question: "C?", impact: "",
  options: [{ label: "X", description: "" }, { label: "Y", description: "" }],
};

/** Five Major questions Q11 to Q15, each a yes or a no. */
export const FIVE: readonly Question[] = [11, 12, 13, 14, 15].map((n) => ({ ...Q1, id: `Q${n}`, question: `Q${n}?` }));

/** `count` Major questions Q1 to Q<count>, each taking a free answer. */
export const questions = (count: number): Question[] =>
  Array.from({ length: count }, (_, k) => ({ ...Q2, id: `Q${k + 1}`, severity: "Major", question: `Q${k + 1}?` }));

/** How many questions are open and how many forms of at most four tabs ask them. */
export const FORM_COUNTS: ReadonlyArray<{ questions: number; forms: number }> = [
  { questions: 0, forms: 0 }, { questions: 1, forms: 1 }, { questions: 4, forms: 1 },
  { questions: 5, forms: 2 }, { questions: 8, forms: 2 }, { questions: 9, forms: 3 },
];

/**
 * A person answering from `script`, one answer per tab of each form (LEFT_OPEN leaves it unanswered; null, or the
 * script run out: nobody answers the form), each tab logged in `log` as "ask <id>".
 */
export function person(script: Array<string | string[] | null>, log: string[]): FakeHumanInput {
  const human = new FakeHumanInput();
  human.answers = script;
  human.onAsk = (q) => log.push(`ask ${q.prompt.split(" ")[0]}`);
  return human;
}

/** A save that logs the open ids and the decided ids. */
export const loggingSave = (log: string[]) => async (open: Question[], ds: Array<{ id: string }>): Promise<void> => {
  log.push(`save ${open.map((q) => q.id).join(",")} / ${ds.map((d) => d.id).join(",")}`);
};

/** A person who answers every tab of every form "ok". */
export function answeringAll(): FakeHumanInput {
  const human = new FakeHumanInput();
  human.pick = () => "ok";
  return human;
}

/** A form the runtime could not show, for `reason`. */
export function failingForm(reason: string): FakeHumanInput {
  const human = new FakeHumanInput();
  human.formFailure = reason;
  return human;
}

/** A file holding Q1 open and no decision yet. */
export function roundStart(): RoundState {
  return { text: "# x — Y\n", open: [Q1], decisions: [] };
}

export const ROUND_HEADINGS = { questions: "## 12. Open questions", decisions: "## 13. Decisions" };

/** What a tab's answer records as a decision of Q1 (Yes, described "keep it", or No), null when it decides nothing. */
export const ANSWER_TEXTS: ReadonlyArray<{ name: string; answer: FormAnswer | null; expected: string | null }> = [
  { name: "records a picked option with its description", answer: { values: ["Yes"] }, expected: "Yes — keep it" },
  { name: "records a picked option without description as its label", answer: { values: ["No"] }, expected: "No" },
  { name: "keeps the tab open on a blank free answer", answer: { text: "  " }, expected: null },
  { name: "records a picked value that is no option as it is", answer: { values: ["Maybe"] }, expected: "Maybe" },
  { name: "keeps the tab open on a pick of blank values only", answer: { values: [" "] }, expected: null },
  { name: "keeps the tab open on no answer", answer: null, expected: null },
];

/**
 * A fold that keeps the questions still open and adds a new one, Q9 then Q10 and on, each time it folds, `times` times
 * at most; `fresh` logs the ids of the decisions each fold received.
 */
export function addingFold(times: number): { fold: (st: RoundState, fresh: readonly Decision[]) => Promise<Folded>; fresh: string[][] } {
  const fresh: string[][] = [];
  const fold = async (st: RoundState, made: readonly Decision[]): Promise<Folded> => {
    fresh.push(made.map((d) => d.id));
    const added: Question[] = fresh.length > times ? [] : [{ ...Q2, id: `Q${8 + fresh.length}`, severity: "Major", question: `Added ${fresh.length}?` }];
    return { ok: true, text: st.text, open: [...st.open, ...added] };
  };
  return { fold, fresh };
}

/** Q1 with an option a person may pick that reads as not knowing. */
export const Q_NOT_SURE: Question = { ...Q1, options: [{ label: "Not sure", description: "" }, { label: "Yes", description: "" }] };
