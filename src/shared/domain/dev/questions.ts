// The open questions of a spec or a change brief and the decisions a person made on them: the rows of the two
// tables, written and read back, the checks of a question as a model gives it, and the tabs of the form a person
// answers them in. An open row (`| # | Severity | Topic | Question | Impact | Options |`) is read by column name, so
// an older file without Topic still reads (topic "") and spec-format.ts and the harness find its severity as
// before; a decision row (`| # | Question | Answer | Date |`) records what was settled, in a section of its own.
// Pure, no IO.
import {
  DECISIONS_HEADER, DECISIONS_HEADING, LEAVE_OPEN, NOT_KNOWN_ANSWERS, OPEN_QUESTIONS_HEADER, OPEN_QUESTIONS_HEADING, OPTION_SEPARATOR,
  RECOMMENDED_MARK,
} from "./markers.ts";
import { formQuestionPrompt, impactOneLine, questionOneLine, severityMustBe } from "./messages.ts";
import type { FormQuestion } from "../human-form.ts";
import { endsWithQuestionMark, withoutFinalQuestionMark } from "./question-mark.ts";
import { sliceWhole } from "./cut-at-word.ts";

export type QuestionSeverity = "Blocking" | "Major";
export const QUESTION_SEVERITIES: readonly QuestionSeverity[] = ["Blocking", "Major"];

/** One answer a question offers: the label a person picks and a line saying what it implies ("" when none). */
export interface QuestionOption { label: string; description: string }

/** One open question; `topic` labels its tab ("" when none); `options[0]` is the recommended answer, `[]` when the
 *  question names none. */
export interface Question {
  id: string; severity: QuestionSeverity; topic: string; question: string; impact: string; options: QuestionOption[];
}
/** One settled question: the question as it was asked, the answer the person gave, the day. */
export interface Decision { id: string; question: string; answer: string; date: string }

export const MAX_QUESTIONS = 12;
export const MAX_OPTIONS = 4;
const MAX_QUESTION_CHARS = 300;
/** A topic labels a tab of the form: a word or two. */
export const MAX_TOPIC_CHARS = 12;
export const MAX_LABEL_CHARS = 60;
export const MAX_DESCRIPTION_CHARS = 120;
const MAX_CELL_CHARS = 300;
const QUESTION_ID = /^Q(\d+)$/;
const SEPARATOR_ROW = /^\|?[-: |]+$/;
/** The mark optionsCell puts after the recommended option, read back at the end of an option, case and spaces aside. */
const RECOMMENDED_AT_END = new RegExp(`\\s*${RECOMMENDED_MARK.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i");

/** A cell breaks its table when it holds a `|` or a line break. */
export const breaksCell = (text: string): boolean => /[|\r\n]/.test(text);

/** Two questions ask the same thing when they read the same, case, accents, spaces, punctuation and a final question
 *  mark of any script aside: a rewrite that only retouches a question ("Refuse, without a cut off ?") asks it again.
 *  A symbol ("<", ">") still counts. */
export const foldQuestion = (text: string): string => withoutFinalQuestionMark(text.toLowerCase()).normalize("NFD")
  .replace(/\p{Mn}/gu, "").replace(/[\s\p{P}]+/gu, " ").trim();

/** `1. Label — description (recommended); 2. Label — description`, an option without description its label alone. */
export function optionsCell(options: readonly QuestionOption[]): string {
  if (options.length === 0) return "—";
  return options
    .map((o, i) => `${i + 1}. ${o.label}${o.description === "" ? "" : `${OPTION_SEPARATOR}${o.description}`}${i === 0 ? RECOMMENDED_MARK : ""}`)
    .join("; ");
}

/** The options of a cell written by optionsCell (or before descriptions, labels alone), or [] when the cell does not
 *  read as such a list or keeps fewer than two. What a hand edit may add is dropped, so that the form never refuses
 *  the question: LEAVE_OPEN, an option without a label, a label an earlier one already holds (trimmed, ignoring case). */
export function parseOptionsCell(cell: string): QuestionOption[] {
  const text = cell.trim();
  if (text === "" || text === "—" || text === "-") return [];
  const parts = text.split(/;\s*/).map((p) => p.trim()).filter((p) => p !== "");
  const out: QuestionOption[] = [];
  const seen = new Set<string>();
  for (const [i, part] of parts.entries()) {
    const m = /^(\d+)\.\s+(.+)$/.exec(part);
    if (m === null || Number(m[1]) !== i + 1) return [];
    const option = m[2].replace(RECOMMENDED_AT_END, "").trim();
    const at = option.indexOf(OPTION_SEPARATOR);
    const label = at < 0 ? option : option.slice(0, at).trim();
    const key = label.toLowerCase();
    if (label === "" || key === LEAVE_OPEN.toLowerCase() || seen.has(key)) continue;
    seen.add(key);
    out.push({ label, description: at < 0 ? "" : option.slice(at + OPTION_SEPARATOR.length).trim() });
  }
  return out.length >= 2 ? out : [];
}

export function questionRow(q: Question): string {
  return `| ${q.id} | ${q.severity} | ${q.topic || "—"} | ${q.question} | ${q.impact || "—"} | ${optionsCell(q.options)} |`;
}

export function decisionRow(d: Decision): string {
  return `| ${d.id} | ${d.question} | ${d.answer} | ${d.date} |`;
}

/** The table lines of a section, [] when there is no row: the section is then left out. */
export function questionTable(questions: readonly Question[]): string[] {
  return questions.length === 0 ? [] : [...OPEN_QUESTIONS_HEADER, ...questions.map(questionRow)];
}

export function decisionTable(decisions: readonly Decision[]): string[] {
  return decisions.length === 0 ? [] : [...DECISIONS_HEADER, ...decisions.map(decisionRow)];
}

const cellsOf = (row: string): string[] =>
  row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

/** The data rows of the tables under each `## ` heading matching `heading`, with their header cells. */
function rowsUnder(text: string, heading: RegExp): Array<{ header: string[]; cells: string[] }> {
  const out: Array<{ header: string[]; cells: string[] }> = [];
  let inside = false;
  let header: string[] | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("## ")) { inside = heading.test(line); header = null; continue; }
    if (!inside) continue;
    if (!line.includes("|")) { header = null; continue; }
    if (SEPARATOR_ROW.test(line.trim())) continue;
    const cells = cellsOf(line);
    if (header === null) { header = cells; continue; }
    out.push({ header, cells });
  }
  return out;
}

const cell = (row: { header: string[]; cells: string[] }, name: string): string => {
  const i = row.header.findIndex((h) => h.replace(/[*_`]/g, "").trim().toLowerCase() === name.toLowerCase());
  return i < 0 ? "" : (row.cells[i] ?? "").trim();
};

/** The highest Q<n> of the ids, 0 when none. */
function highest(ids: Iterable<string>): number {
  let max = 0;
  for (const id of ids) {
    const m = QUESTION_ID.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
}

/** The open questions of a file, as written by questionRow or by hand: a row without a Q<n> id, or with one an
 *  earlier row or `taken` (the decisions' ids) already holds, gets the next free one; a severity other than Blocking
 *  reads Major, a row without a question is skipped. */
export function parseOpenQuestions(text: string, taken: readonly string[] = []): Question[] {
  const rows = rowsUnder(text, OPEN_QUESTIONS_HEADING);
  let next = Math.max(highest(taken), highest(rows.map((r) => cell(r, "#")))) + 1;
  const used = new Set(taken);
  const out: Question[] = [];
  for (const r of rows) {
    const question = cell(r, "Question");
    if (question === "") continue;
    const own = cell(r, "#");
    const id = QUESTION_ID.test(own) && !used.has(own) ? own : `Q${next++}`;
    used.add(id);
    const severity: QuestionSeverity = cell(r, "Severity").replace(/[*_`]/g, "").trim().toLowerCase() === "blocking"
      ? "Blocking" : "Major";
    const impact = cell(r, "Impact");
    const topic = cell(r, "Topic");
    out.push({
      id, severity, topic: topic === "—" ? "" : topic, question, impact: impact === "—" ? "" : impact,
      options: parseOptionsCell(cell(r, "Options")),
    });
  }
  return out;
}

export function parseDecisions(text: string): Decision[] {
  return rowsUnder(text, DECISIONS_HEADING)
    .map((r) => ({ id: cell(r, "#"), question: cell(r, "Question"), answer: cell(r, "Answer"), date: cell(r, "Date") }))
    .filter((d) => d.question !== "" && d.answer !== "");
}

/** A question as a model gives it, before it has an id. */
export interface DraftQuestion { severity: string; topic: string; question: string; impact: string; options: QuestionOption[] }

export const QUESTION_SCHEMA: object = {
  type: "object",
  properties: {
    severity: { type: "string", enum: [...QUESTION_SEVERITIES] },
    topic: { type: "string" },
    question: { type: "string" },
    impact: { type: "string" },
    options: {
      type: "array",
      items: {
        type: "object",
        properties: { label: { type: "string" }, description: { type: "string" } },
        required: ["label", "description"],
      },
    },
  },
  required: ["severity", "topic", "question", "impact", "options"],
};

/** One line, the separators of a row (';' and '|') turned into commas. */
const oneRowLine = (text: string): string => text.replace(/\s*[;|]\s*/g, ", ").replace(/\s+/g, " ").trim();

const textOf = (v: unknown): string => (typeof v === "string" ? v : "");

/** The topic of a question as a model gave it, made to label a tab without a second call: one line, no '|', cut at
 *  MAX_TOPIC_CHARS. */
export function tidyTopic(raw: string): string {
  return sliceWhole(raw.replace(/[|\s]+/g, " ").trim(), MAX_TOPIC_CHARS).trim();
}

/**
 * The options of a question as a model gave them, made to fit a row without a second call: an option is
 * `{ label, description }` or a plain string (a label without description); each part on one line, its ';' and '|'
 * (the separators of the row) turned into commas, a label's OPTION_SEPARATOR turned into a comma, a description
 * longer than a row holds cut; the empty labels, the repeats and LEAVE_OPEN (a tab left unanswered keeps its question
 * open) dropped, MAX_OPTIONS kept. A question left with one option, or with a kept label longer than a tab shows, has
 * none: it is asked as free text.
 */
export function tidyOptions(options: readonly unknown[]): QuestionOption[] {
  const seen = new Set<string>();
  const kept: QuestionOption[] = [];
  for (const raw of options) {
    const fields = typeof raw === "object" && raw !== null ? raw as Record<string, unknown> : {};
    const label = oneRowLine(typeof raw === "string" ? raw : textOf(fields.label))
      .split(OPTION_SEPARATOR.trim()).map((p) => p.trim()).filter((p) => p !== "").join(", ");
    const description = oneRowLine(textOf(fields.description));
    const key = label.toLowerCase();
    if (label === "" || key === LEAVE_OPEN.toLowerCase() || seen.has(key)) continue;
    seen.add(key);
    kept.push({
      label,
      description: description.length > MAX_DESCRIPTION_CHARS ? `${sliceWhole(description, MAX_DESCRIPTION_CHARS - 1).trimEnd()}…` : description,
    });
  }
  const shown = kept.slice(0, MAX_OPTIONS);
  if (shown.length < 2 || shown.some((o) => o.label.length > MAX_LABEL_CHARS)) return [];
  return shown;
}

/** What is wrong with question `k` of an answer: [] when it is one closed question fitting a row. Its topic and options
 *  are not checked: every caller reads them through tidyTopic and tidyOptions, which cut, clean or drop what would not
 *  fit, so none of them is ever refused. */
export function draftQuestionProblems(q: DraftQuestion, k: number): string[] {
  const problems: string[] = [];
  if (!QUESTION_SEVERITIES.includes(q.severity as QuestionSeverity)) problems.push(severityMustBe(k));
  const text = q.question.trim();
  if (text === "" || breaksCell(text) || text.length > MAX_QUESTION_CHARS || !endsWithQuestionMark(text)) {
    problems.push(questionOneLine(k, MAX_QUESTION_CHARS));
  }
  if (breaksCell(q.impact) || q.impact.length > MAX_CELL_CHARS) problems.push(impactOneLine(k));
  return problems;
}

/**
 * The open questions after a draft: the model's, each numbered after every id already used (open or decided), a
 * question that asks what a decision settled dropped, as is one asked twice or one that reads the same as a kept
 * question (foldQuestion), which keeps its id.
 */
export function numberQuestions(
  drafts: readonly DraftQuestion[], decisions: readonly Decision[], kept: readonly Question[] = [],
): Question[] {
  const settled = new Set(decisions.map((d) => foldQuestion(d.question)));
  const out: Question[] = [...kept];
  const seen = new Set(out.map((q) => foldQuestion(q.question)));
  let next = highest([...decisions.map((d) => d.id), ...kept.map((q) => q.id)]) + 1;
  for (const d of drafts) {
    const key = foldQuestion(d.question);
    if (settled.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `Q${next++}`, severity: d.severity === "Blocking" ? "Blocking" : "Major", topic: d.topic.trim(),
      question: d.question.trim(), impact: d.impact.trim(),
      options: d.options.map((o) => ({ label: o.label.trim(), description: o.description.trim() })),
    });
  }
  return out;
}

/** The questions of `after` neither open in `before` by their id nor reading the same as one of them (foldQuestion):
 *  those a rewrite of the file added. A question the rewrite only retouched is not asked again. */
export function addedQuestions(before: readonly Question[], after: readonly Question[]): Question[] {
  const open = new Set(before.map((q) => q.id));
  const asked = new Set(before.map((q) => foldQuestion(q.question)));
  return after.filter((q) => !open.has(q.id) && !asked.has(foldQuestion(q.question)));
}

/** Blocking first, then Major, each in its order. */
export function askingOrder(questions: readonly Question[]): Question[] {
  return [...questions.filter((q) => q.severity === "Blocking"), ...questions.filter((q) => q.severity !== "Blocking")];
}

/** A free answer as NOT_KNOWN_ANSWERS are compared: lower case, without accents nor apostrophes, the spaces, the
 *  punctuation and the symbols around it dropped, the spaces inside it single. */
const foldAnswer = (text: string): string => text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "")
  .replace(/['\u2018\u2019`\u00b4]/g, "").replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, "").replace(/\s+/g, " ");

const NOT_KNOWN = new Set(NOT_KNOWN_ANSWERS.map(foldAnswer));

/** Question marks alone, of any width, an exclamation mark after them allowed: "?", "??", "?!". */
const QUESTION_MARKS_ONLY = /^[?\uFF1F]+!?$/;

/** True when a free answer only says the person does not know (one of NOT_KNOWN_ANSWERS, whole, or question marks
 *  alone): it decides nothing. An answer of other symbols alone ("👍", "-") folds to nothing and decides. */
export function saysNotKnown(answer: string): boolean {
  if (QUESTION_MARKS_ONLY.test(answer.trim())) return true;
  const folded = foldAnswer(answer);
  return folded !== "" && NOT_KNOWN.has(folded);
}

/** The decision a person made, its answer fitting a cell. */
export function decide(q: Question, answer: string, date: string): Decision {
  const flat = answer.replace(/\s*[\r\n]+\s*/g, " ").replace(/\|/g, "/").trim();
  return { id: q.id, question: q.question, answer: flat.length > MAX_CELL_CHARS ? `${sliceWhole(flat, MAX_CELL_CHARS - 1)}…` : flat, date };
}

/** The tabs of `questions`, in their order: each labelled by its topic (its id when it has none), its impact under
 *  the prompt, its options described, the first one recommended, one pick each. A question without options takes a free answer.
 *  The runtime marks the recommended option itself, the form's default answer (nobody answering) set (Orkeon #517). */
export function formQuestions(questions: readonly Question[]): FormQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    header: q.topic === "" ? q.id : q.topic,
    prompt: formQuestionPrompt(q.id, q.severity, q.question),
    ...(q.impact === "" ? {} : { detail: q.impact }),
    options: q.options.map((o) => (o.description === "" ? { label: o.label } : { label: o.label, description: o.description })),
    multi: false,
    ...(q.options.length === 0 ? {} : { recommended: 0 }),
  }));
}

/**
 * The text with its open-questions and decisions sections replaced by these tables: both old sections are taken
 * out and the new ones written where the first of them stood (at the end when there was none). An empty table
 * leaves its section out.
 */
export function withQuestionSections(
  text: string, open: readonly Question[], decisions: readonly Decision[], headings: { questions: string; decisions: string },
): string {
  const lines = text.replace(/\s+$/, "").split(/\r?\n/);
  const kept: string[] = [];
  let at = -1;
  let skipping = false;
  for (const line of lines) {
    if (line.startsWith("## ")) {
      skipping = OPEN_QUESTIONS_HEADING.test(line) || DECISIONS_HEADING.test(line);
      if (skipping && at < 0) at = kept.length;
    }
    if (!skipping) kept.push(line);
  }
  const block = (heading: string, table: string[]): string[] => (table.length === 0 ? [] : [heading, "", ...table, ""]);
  const inserted = [...block(headings.questions, questionTable(open)), ...block(headings.decisions, decisionTable(decisions))];
  const where = at < 0 ? kept.length : at;
  const head = kept.slice(0, where);
  if (inserted.length > 0 && head.length > 0 && head[head.length - 1].trim() !== "") head.push("");
  const out = [...head, ...inserted, ...kept.slice(where)];
  return `${out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

/** True when a question already opens with its target ("UC-02 (…)", "UC-02: …"): it is not named twice. */
const startsWithTarget = (question: string, target: string): boolean =>
  target !== "" && question.trimStart().startsWith(target) && !/^[\p{L}\p{N}_-]/u.test(question.trimStart().slice(target.length));

/** The rows of a review as questions to add: their topic and options as the review gave them (none for a question
 *  that is not a choice, asked as text), the evidence as the impact. */

export function reviewDrafts(
  rows: ReadonlyArray<{ severity: string; question: string; evidence: string; target: string; topic: string; options: readonly QuestionOption[] }>,
  whole: string,
): DraftQuestion[] {
  return rows.map((r) => ({
    severity: r.severity,
    question: (r.target === whole || startsWithTarget(r.question, r.target) ? r.question : `${r.target}: ${r.question}`)
      .replace(/[|\r\n]+/g, " ").trim(),
    topic: r.topic,
    impact: `review, ${r.evidence}`.replace(/[|\r\n]+/g, " ").trim(),
    options: r.options.map((o) => ({ label: o.label, description: o.description })),
  }));
}
