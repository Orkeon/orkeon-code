// Questions, decisions and texts the question helpers are tested on.
import { decide, withQuestionSections } from "../../../../src/shared/domain/dev/questions.ts";
import type { DraftQuestion, Question, QuestionOption } from "../../../../src/shared/domain/dev/questions.ts";
import type { FormQuestion } from "../../../../src/shared/domain/human-form.ts";

/** An option, its description "" unless given. */
export const option = (label: string, description = ""): QuestionOption => ({ label, description });

export const Q1: Question = {
  id: "Q1", severity: "Major", topic: "Cut-off", question: "Refuse without a cut-off?", impact: "the command",
  options: [option("Refuse", "the command stops and names the flag"), option("90 days")],
};
export const Q2: Question = { id: "Q2", severity: "Blocking", topic: "", question: "Prune a pinned entry?", impact: "", options: [] };

/** The tabs of Q1 and Q2. */
export const Q1_Q2_TABS: readonly FormQuestion[] = [
  {
    id: "Q1", header: "Cut-off", prompt: "Q1 (Major): Refuse without a cut-off?", detail: "the command",
    options: [{ label: "Refuse", description: "the command stops and names the flag" }, { label: "90 days" }], multi: false,
    recommended: 0,
  },
  { id: "Q2", header: "Q2", prompt: "Q2 (Blocking): Prune a pinned entry?", options: [], multi: false },
];

/** Hand-edited options cells, and the options read from them. */
export const HAND_EDITED_OPTIONS: ReadonlyArray<{ name: string; cell: string; expected: readonly QuestionOption[] }> = [
  {
    name: "drops a later option repeating an earlier label, trimmed and ignoring case",
    cell: "1. Yes (recommended); 2. No; 3.  yes — again", expected: [option("Yes"), option("No")],
  },
  { name: "drops an option without a label", cell: "1. Yes (recommended); 2. (recommended); 3. No", expected: [option("Yes"), option("No")] },
  { name: "reads no option when the repeats dropped leave fewer than two", cell: "1. Yes (recommended); 2. YES", expected: [] },
];

/** A question whose recommended option has no description. */
export const UNDESCRIBED_FIRST: Question = { ...Q1, options: [option("Refuse"), option("90 days", "a window")] };

/** The headings of the two sections. */
export const H = { questions: "## 12. Open questions", decisions: "## 13. Decisions" };

/** A spec with a context section only. */
export const CONTEXT_ONLY = "# x — Y\n\n## 1. Context\n\nC.\n";

/** The spec with Q1 and Q2 open and Q1 decided. */
export function writtenSections(): string {
  return withQuestionSections(CONTEXT_ONLY, [Q1, Q2], [decide(Q1, "Refuse", "2026-10-24")], H);
}

/** The spec with Q1 open and a section after, rewritten with no open question and Q1 decided with an answer that
 *  breaks a cell. */
export function rewrittenSections(): string {
  const before = withQuestionSections(CONTEXT_ONLY, [Q1], [], H) + "\n## 14. After\n\nA.\n";
  return withQuestionSections(before, [], [decide(Q1, "a | b\nc", "2026-10-24")], H);
}

/** A section with a row numbered Q3 and a hand-written one numbered 1, its severity in lower case. */
export const HAND_WRITTEN_ROWS = "## 12. Open questions\n\n| # | Severity | Question | Impact | Options |\n|---|---|---|---|---|\n| Q3 | Major | A? | — | — |\n| 1 | blocking | B? | x | y |\n";

/** Hand-written sections whose rows repeat an id, the decisions' ids taken, and the ids read. */
export const REPEATED_IDS: ReadonlyArray<{ name: string; text: string; taken: readonly string[]; expected: readonly string[] }> = [
  {
    name: "renumbers a row whose id an earlier row holds",
    text: "## 12. Open questions\n\n| # | Severity | Question | Impact | Options |\n|---|---|---|---|---|\n" +
      "| Q3 | Major | A? | — | — |\n| Q3 | Major | B? | — | — |\n",
    taken: [], expected: ["Q3", "Q4"],
  },
  {
    name: "renumbers a row whose id a decision holds",
    text: "## 12. Open questions\n\n| # | Severity | Question | Impact | Options |\n|---|---|---|---|---|\n" +
      "| Q2 | Major | A? | — | — |\n| Q4 | Major | B? | — | — |\n",
    taken: ["Q2"], expected: ["Q5", "Q4"],
  },
];

/** A section written before the Topic column and descriptions: options are labels alone. */
export const OLDER_ROWS = "## 12. Open questions\n\n| # | Severity | Question | Impact | Options |\n|---|---|---|---|---|\n" +
  "| Q1 | Major | A? | x | 1. Yes (recommended); 2. No |\n";

/** Three drafts: one Q1's decision settled, one Q2 kept asks, one new. */
export const DRAFTS: readonly DraftQuestion[] = [
  { severity: "Major", topic: "", question: "refuse without a cut-off", impact: "", options: [] },
  { severity: "Major", topic: "", question: "Prune a pinned entry?", impact: "", options: [] },
  { severity: "Blocking", topic: "Report", question: "Show what is removed?", impact: "", options: [option("Yes"), option("No")] },
];

/** A draft fitting a row and a tab, changed by `patch`. */
export const draft = (patch: Partial<DraftQuestion> = {}): DraftQuestion => ({
  severity: "Major", topic: "Scope", question: "Fine?", impact: "", options: [option("A", "the first way"), option("B")], ...patch,
});

/** Drafts with one problem of form each. */
export const ONE_PROBLEM_DRAFTS: ReadonlyArray<{ name: string; draft: DraftQuestion }> = [
  { name: "finds one problem in a question over 300 characters", draft: draft({ question: `${"q".repeat(300)}?` }) },
  { name: "finds one problem in a question on two lines", draft: draft({ question: "Which\nway?" }) },
  { name: "finds one problem in an impact over 300 characters", draft: draft({ impact: "i".repeat(301) }) },
  { name: "finds one problem in an impact holding '|'", draft: draft({ impact: "a | b" }) },
];

/** Two review rows, one on a use case, one on the whole spec. */
export const REVIEW_ROWS = [
  { severity: "Blocking", question: "Is it told?", evidence: "§ 4", target: "UC-01", topic: "", options: [] },
  { severity: "Major", question: "Whole?", evidence: "§ 2", target: "spec", topic: "", options: [] },
];

/** A review row that is a choice: its topic and two options, the recommended first. */
export const REVIEW_CHOICE_ROW = {
  severity: "Blocking", question: "Which currency does a refund use?", evidence: "§ 4", target: "spec", topic: "Currency",
  options: [option("Original", "the currency paid"), option("Account", "the account's currency")],
};

/** Review rows on a use case, whose question names its target or not, and the question each becomes. */
export const REVIEW_TARGET_CASES: ReadonlyArray<{ name: string; question: string; expected: string }> = [
  { name: "names the target before a question that does not", question: "Is the export part of the request?", expected: "UC-02: Is the export part of the request?" },
  { name: "does not name twice a target the question opens with", question: "UC-02 (export of a selection) is part of the request?", expected: "UC-02 (export of a selection) is part of the request?" },
  { name: "names the target before a question opening with a longer id", question: "UC-021 is part of the request?", expected: "UC-02: UC-021 is part of the request?" },
];

/** Options as a model gives them and what fits a row. */
export const TIDY_OPTIONS: ReadonlyArray<{ name: string; options: readonly unknown[]; expected: readonly QuestionOption[] }> = [
  {
    name: "keeps options that fit as they are", options: [{ label: "No", description: "keep all" }, { label: "Yes", description: "" }],
    expected: [option("No", "keep all"), option("Yes")],
  },
  { name: "takes a plain string as a label without description", options: ["No", "Yes"], expected: [option("No"), option("Yes")] },
  {
    name: "turns the row's separators into commas", options: [{ label: "Console only; no file", description: "a | b" }, "Both | always"],
    expected: [option("Console only, no file", "a, b"), option("Both, always")],
  },
  { name: "cleans the separator out of a label", options: [{ label: "Refuse — say why", description: "" }, "Go"], expected: [option("Refuse, say why"), option("Go")] },
  { name: "puts an option on one line", options: [{ label: "No,\nnever", description: "x\ny" }, "Yes"], expected: [option("No, never", "x y"), option("Yes")] },
  {
    name: "cuts a description over 120 characters", options: [{ label: "No", description: "d".repeat(130) }, "Yes"],
    expected: [option("No", `${"d".repeat(119)}…`), option("Yes")],
  },
  {
    name: "cuts a description without splitting a character", options: [{ label: "No", description: `${"d".repeat(118)}\u{1F600}b` }, "Yes"],
    expected: [option("No", `${"d".repeat(118)}…`), option("Yes")],
  },
  { name: "drops an empty option and a repeat", options: ["No", " ", "no", { label: "" }, 7, "Yes"], expected: [option("No"), option("Yes")] },
  { name: "keeps four options at most", options: ["a", "b", "c", "d", "e"], expected: ["a", "b", "c", "d"].map((l) => option(l)) },
  {
    name: "keeps the four first options when only a fifth label is over 60 characters", options: ["a", "b", "c", "d", "y".repeat(61)],
    expected: ["a", "b", "c", "d"].map((l) => option(l)),
  },
  { name: "drops an option to leave the question open", options: ["No", "leave it open", "Yes"], expected: [option("No"), option("Yes")] },
  { name: "leaves a question with a single option without options", options: ["Yes"], expected: [] },
  { name: "leaves a question with a label over 60 characters without options", options: ["No", "y".repeat(61)], expected: [] },
];

/** Topics as a model gives them and the tab label kept. */
export const TIDY_TOPIC: ReadonlyArray<{ name: string; topic: string; expected: string }> = [
  { name: "keeps a short topic", topic: "Cut-off", expected: "Cut-off" },
  { name: "cuts a topic at 12 characters", topic: "Retention policy", expected: "Retention po" },
  { name: "puts a topic on one line without a bar", topic: "a|b\nc", expected: "a b c" },
  { name: "cuts a topic without splitting a character", topic: "abcdefghijk\u{1F600}x", expected: "abcdefghijk" },
];

/** A question written in Chinese, closed by the full-width question mark (U+FF1F). */
export const FULL_WIDTH_QUESTION = "\u4FDD\u7559\u7F13\u5B58\u5417\uFF1F";

/** Q1's question as a rewrite retouches it: case, accents, punctuation and spaces changed, nothing else. */
export const RETOUCHED_Q1 = "Refusé, without a cut off ?";

/** The questions open before a rewrite and after it, and the ids the rewrite added. */
export const ADDED_QUESTIONS: ReadonlyArray<{ name: string; before: readonly Question[]; after: readonly Question[]; expected: readonly string[] }> = [
  { name: "finds a question whose id was not open before", before: [Q1], after: [Q1, { ...Q2, id: "Q3" }], expected: ["Q3"] },
  { name: "finds none when the rewrite only settled questions", before: [Q1, Q2], after: [Q2], expected: [] },
  { name: "finds none when the rewrite kept the questions, reworded", before: [Q1], after: [{ ...Q1, question: "Refuse?" }], expected: [] },
  {
    name: "finds none when the rewrite gave an open question a new id, its wording only retouched", before: [Q1],
    after: [Q1, { ...Q1, id: "Q3", question: RETOUCHED_Q1 }], expected: [],
  },
  { name: "finds every question when none was open before", before: [], after: [Q1, Q2], expected: ["Q1", "Q2"] },
];

/** Free answers that only say the person does not know, as a person types them: case, accents, apostrophes, spaces
 *  and punctuation around varying. */
export const NOT_KNOWN_ANSWER_CASES: readonly string[] = [
  "I don't know", "i dont know", "Don't know", "dont know", "I don\u2019t know.", "no idea", "No idea!", "not sure",
  "idk", "?", "??", "  dunno ", "Leave it open", "je sais pas", "Je ne sais pas.", "sais pas", "ne sais pas",
  "aucune idée", "Aucune idee", "pas d'idée", "pas d\u2019idée", "pas sûr", "PAS SUR", "j'sais pas", "jsp",
  "je ne suis pas sûre", "« je sais pas »", "?!", " ? ", "\uFF1F",
];

/** Free answers that decide something, though some start with or hold a phrase of not knowing. */
export const KNOWN_ANSWERS: readonly string[] = [
  "je sais pas, plutôt X", "not sure, maybe 90 days", "No idea is too small to refuse", "Refuse", "I know",
  "je sais", "pas de cut-off", "unknown entries are kept", "\u{1F44D}", "-", "\u2026", "unknown", "inconnu",
];

/** An answer over 300 characters whose cut at 299 would fall inside an emoji, and the answer it is cut to. */
export const ANSWER_CUT_IN_A_CHARACTER = { answer: `${"a".repeat(298)}\u{1F600}b`, expected: `${"a".repeat(298)}…` };
