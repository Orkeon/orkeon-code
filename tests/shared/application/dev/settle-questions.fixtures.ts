// The questions and the scripted person settleQuestions and questionRound are tested with.
import { FakeHumanInput } from "../../../support/doubles/fake-human-input.ts";
import type { Question } from "../../../../src/shared/domain/dev/questions.ts";
import type { RoundState } from "../../../../src/shared/application/dev/question-round.ts";

const yesNo = [{ label: "Yes", description: "keep it" }, { label: "No", description: "" }];

export const Q1: Question = { id: "Q1", severity: "Major", topic: "Scope", question: "A?", impact: "", options: yesNo };
export const Q2: Question = { id: "Q2", severity: "Blocking", topic: "", question: "B?", impact: "", options: [] };
export const Q3: Question = {
  id: "Q3", severity: "Major", topic: "", question: "C?", impact: "",
  options: [{ label: "X", description: "" }, { label: "Y", description: "" }],
};

/** Five Major questions Q11 to Q15, each a yes or a no. */
export const FIVE: readonly Question[] = [11, 12, 13, 14, 15].map((n) => ({ ...Q1, id: `Q${n}`, question: `Q${n}?` }));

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

/** A file holding Q1 open and no decision yet. */
export function roundStart(): RoundState {
  return { text: "# x — Y\n", open: [Q1], decisions: [] };
}

export const ROUND_HEADINGS = { questions: "## 12. Open questions", decisions: "## 13. Decisions" };
