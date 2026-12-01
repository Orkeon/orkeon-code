// The reviewer's answer: the JSON schema its review is extracted into, and the
// check that turns the extraction into a ReviewAnswer or the list of what is wrong
// with it. Pure, no IO. Only two severities exist: wording is never reported, so a
// review has no Minor row. Each row targets what the caller says it may (in plan
// mode the global plan or one of its batches) and cites where it comes from. Its topic and its options (a question
// that is a choice) go through the tidying of a draft question, so they are never a reason to refuse. Once re-asked, a row whose evidence
// still cites nothing is kept, marked NO_CITATION, rather than one row dropping the whole review (reviewChecks).

import type { Checked } from "../agents/charter.ts";
import { endsWithQuestionMark } from "./question-mark.ts";
import { tidyOptions, tidyTopic } from "./questions.ts";
import type { QuestionOption } from "./questions.ts";
import {
  ANSWER_NOT_AN_OBJECT, atMostRows, NO_CITATION, QUESTION_EMPTY, QUESTION_NO_MARK, questionLongerThan, ROWS_MUST_BE_A_LIST,
  rowEvidenceCitesNothing, rowEvidenceEmpty, rowOneClosedQuestion, rowRepeats, rowSeverityMustBe, rowTargetNotOneOf,
  rowTwoTargets, VERDICT_CLEAR_OR_GAPS,
} from "./messages.ts";

export type ReviewSeverity = "Blocking" | "Major";
/** One review question; `topic` labels its tab ("" when none), `options[0]` is the recommended answer, `[]` when the
 *  question is not a choice. */
export interface ReviewRow {
  severity: ReviewSeverity; question: string; evidence: string; target: string; topic: string; options: QuestionOption[];
}
export interface ReviewAnswer { verdict: "CLEAR" | "GAPS"; rows: ReviewRow[] }
/** What a row may target. Plan mode: ["plan", "F1", …, "Fn"]. A target is one of them, alone or followed by a
 *  qualifier (`F2 (step 1)` is F2); one that names two of them is refused. */
export interface ReviewCheckContext {
  targets: readonly string[];
  /** Keep a row whose evidence cites nothing, marked NO_CITATION, instead of refusing it (the last try). */
  uncitedKept?: boolean;
}

export const MAX_REVIEW_ROWS = 12;
const MAX_QUESTION_CHARS = 300;
const SEVERITIES: readonly ReviewSeverity[] = ["Blocking", "Major"];

export const REVIEW_ANSWER_SCHEMA: object = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["CLEAR", "GAPS"] },
    rows: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: [...SEVERITIES] },
          question: { type: "string" },
          evidence: { type: "string" },
          target: { type: "string" },
          topic: { type: "string" },
          options: {
            type: "array",
            items: {
              type: "object",
              properties: { label: { type: "string" }, description: { type: "string" } },
              required: ["label", "description"],
            },
          },
        },
        required: ["severity", "question", "evidence", "target", "topic", "options"],
      },
    },
  },
  required: ["verdict", "rows"],
};

/** A path:line, a section (§ 3, §3, § Anchors) or a heading of the plan (## …). */
const PATH_LINE = /[A-Za-z0-9_./-]+:\d+/;
const SECTION = /§ ?\S/;
const HEADING = /##\s*\S/;

/** `value` as one table cell: a line break becomes a space, a `\` then a `|` are escaped (the backslash first, so
 *  that a `\` before a `|` cannot undo the pipe's escape). A quoted design row or a path with a `|` is no reason
 *  to refuse the row and run the extraction again. */
function cell(value: string): string {
  return value.replace(/\s*[\r\n]+\s*/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function fold(question: string): string {
  return question.toLowerCase().replace(/\s+/g, " ");
}

/** "plan, F1…F3" for a plan's targets; the plain list when there are fewer than three. */
function targetList(targets: readonly string[]): string {
  if (targets.length < 3) return targets.join(", ");
  return `${targets[0]}, ${targets[1]}…${targets[targets.length - 1]}`;
}

const WORD = "[A-Za-z0-9_]";
const escaped = (id: string): string => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whether `id` stands in `text` as a whole word (`F1` in `F1-F3`, not in `F12`). */
const wholeWord = (text: string, id: string): boolean => new RegExp(`(?:^|(?!${WORD}).)${escaped(id)}(?!${WORD})`, "i").test(text);

/** The allowed id a target names: equal to one, or one followed by a qualifier (`F2 (step 1)`, `F3: step 2`), case
 *  folded, the longest id first; `{ two: true }` when the qualifier names a second allowed id as a whole word
 *  (`plan (F2)`, `F1-F3`); null when none (`F4`, `F12` when F1 alone is allowed). */
export function targetId(target: string, targets: readonly string[]): { id: string } | { two: true } | null {
  const named = target.trim();
  const byLength = [...targets].sort((a, b) => b.length - a.length);
  const id = byLength.find((t) => new RegExp(`^${escaped(t)}(?!${WORD})`, "i").test(named));
  if (id === undefined) return null;
  const rest = named.slice(id.length);
  return byLength.some((t) => wholeWord(rest, t)) ? { two: true } : { id };
}

/** Why a question is not one closed question fitting a table cell, or undefined when it is. */
function questionFault(question: string): string | undefined {
  if (question === "") return QUESTION_EMPTY;
  if (question.length > MAX_QUESTION_CHARS) return questionLongerThan(MAX_QUESTION_CHARS);
  if (!endsWithQuestionMark(question)) return QUESTION_NO_MARK;
  return undefined;
}

function citesSource(evidence: string): boolean {
  return PATH_LINE.test(evidence) || SECTION.test(evidence) || HEADING.test(evidence);
}

function checkRow(value: unknown, k: number, ctx: ReviewCheckContext, problems: string[]): ReviewRow | undefined {
  const item = isPlainObject(value) ? value : {};
  const before = problems.length;
  const severity = text(item.severity);
  if (!SEVERITIES.includes(severity as ReviewSeverity)) problems.push(rowSeverityMustBe(k));
  const question = cell(text(item.question));
  const fault = questionFault(question);
  if (fault !== undefined) problems.push(rowOneClosedQuestion(k, fault));
  let evidence = cell(text(item.evidence));
  if (evidence === "") problems.push(rowEvidenceEmpty(k));
  else if (!citesSource(evidence)) {
    if (ctx.uncitedKept === true) evidence = `${evidence} ${NO_CITATION}`;
    else problems.push(rowEvidenceCitesNothing(k));
  }
  const named = text(item.target);
  const target = targetId(named, ctx.targets);
  if (target === null) problems.push(rowTargetNotOneOf(k, named, targetList(ctx.targets)));
  else if ("two" in target) problems.push(rowTwoTargets(k, named));
  if (problems.length > before || target === null || "two" in target) return undefined;
  return {
    severity: severity as ReviewSeverity, question, evidence, target: target.id,
    topic: tidyTopic(text(item.topic)), options: tidyOptions(Array.isArray(item.options) ? item.options : []),
  };
}

export function checkReviewAnswer(value: unknown, ctx: ReviewCheckContext): Checked<ReviewAnswer> {
  if (!isPlainObject(value)) return { ok: false, problems: [ANSWER_NOT_AN_OBJECT] };
  const problems: string[] = [];
  const said = text(value.verdict);
  if (said !== "CLEAR" && said !== "GAPS") problems.push(VERDICT_CLEAR_OR_GAPS);

  const rows: ReviewRow[] = [];
  // The rows are the substance: the verdict follows them. A review that opens with "CLEAR" and then asks two
  // questions is GAPS, whatever word the extraction copied.
  let verdict: ReviewAnswer["verdict"] = said === "GAPS" ? "GAPS" : "CLEAR";
  if (!Array.isArray(value.rows)) {
    problems.push(ROWS_MUST_BE_A_LIST);
  } else {
    verdict = value.rows.length > 0 ? "GAPS" : "CLEAR";
    if (value.rows.length > MAX_REVIEW_ROWS) problems.push(atMostRows(MAX_REVIEW_ROWS, value.rows.length));
    const seen = new Map<string, number>();
    value.rows.forEach((item, i) => {
      const k = i + 1;
      const checked = checkRow(item, k, ctx, problems);
      const question = isPlainObject(item) ? text(item.question) : "";
      if (question !== "") {
        const first = seen.get(fold(question));
        if (first !== undefined) problems.push(rowRepeats(k, first));
        else seen.set(fold(question), k);
      }
      if (checked) rows.push(checked);
    });
  }

  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, value: { verdict, rows } };
}

/** The checks of a review over `targets`: the first try refuses an uncited row, the last one keeps it marked. */
export function reviewChecks(targets: readonly string[]): {
  check: (value: unknown) => Checked<ReviewAnswer>; lastCheck: (value: unknown) => Checked<ReviewAnswer>;
} {
  return {
    check: (value) => checkReviewAnswer(value, { targets }),
    lastCheck: (value) => checkReviewAnswer(value, { targets, uncitedKept: true }),
  };
}
