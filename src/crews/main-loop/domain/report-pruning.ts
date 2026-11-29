// The pruning of the joined reports of explore_parallel (docs/turn.md, "The explorer", ADR 0052): past one file_read's
// cut, the host's decision model says of each section of a report whether it helps answer its brief's question, and
// the least relevant sections are cut until the result fits. Pure: the threshold, the sections of a report, the
// questions and their state, the scores read back, the choice of the sections cut and the report that remains. A kept
// section stays whole, so its citations stay; a report keeps one section at least, and says what was cut.

import type { DecisionAnswers, DecisionQuestions } from "../../../shared/domain/decision/questions.ts";
import { yesNo } from "../../../shared/domain/decision/questions.ts";
import { FILE_READ_CUT_CHARS } from "../../../shared/domain/compaction-thresholds.ts";
import { reportCitations } from "./report.ts";
import { reportSectionsCut, sectionBlock, sectionHelps, sectionsState } from "./prompts.ts";

/** The joined reports past which they are pruned: one file_read's cut (FILE_READ_CUT_CHARS), what one read may bring; the
 *  doc of compaction.prune names the same number (config-schema.ts). */
export const JOINED_REPORTS_PRUNE_CHARS = FILE_READ_CUT_CHARS;
/** The sections of one report judged in one request; the sections past them are kept as they are. */
export const MAX_SECTIONS_JUDGED = 24;
/** A section as the decision model reads it: its head is enough to judge it. */
export const SECTION_STATE_CHARS = 1_200;
/** The brief's question as the decision model reads it. */
export const QUESTION_STATE_CHARS = 2_000;
/** The citations of the cut sections the mark names at most; it counts the others as `+N more`. */
export const MAX_CUT_CITATIONS = 12;

const HEADING = /^#{1,6}\s/;
const FENCE = /^\s*```/gm;

const SECTION_SEPARATOR = "\n\n";

const cut = (text: string, max: number): string => text.length <= max ? text : text.slice(0, max);
/** A block with its blank lines at both ends taken out: the indentation of its first line stays. */
const withoutBlankEnds = (block: string): string => block.replace(/^(?:[ \t]*\n)+/, "").trimEnd();
const openFence = (text: string): boolean => (text.match(FENCE)?.length ?? 0) % 2 === 1;

/** The sections of a report, in its order: its blocks between blank lines (CRLF read as LF), a heading alone joined
 *  to the block after it, a fenced block kept whole across the blank lines it holds. */
export function reportSections(text: string): string[] {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n[ \t]*\n/).map(withoutBlankEnds).filter((b) => b.trim() !== "");
  const sections: string[] = [];
  let pending = "";
  for (const block of blocks) {
    pending = pending === "" ? block : `${pending}${SECTION_SEPARATOR}${block}`;
    const headingAlone = HEADING.test(pending) && !pending.includes("\n");
    if (headingAlone || openFence(pending)) continue;
    sections.push(pending);
    pending = "";
  }
  if (pending !== "") sections.push(pending);
  return sections;
}

const sectionName = (n: number): string => `s${n}`;

/** What the decision model reads for one report: its brief's question and its first MAX_SECTIONS_JUDGED sections. */
export function relevanceState(question: string, sections: readonly string[]): string {
  const blocks = sections.slice(0, MAX_SECTIONS_JUDGED).map((s, i) => sectionBlock(sectionName(i + 1), cut(s, SECTION_STATE_CHARS)));
  return sectionsState(cut(question.trim(), QUESTION_STATE_CHARS), blocks);
}

/** One yes or no per section judged: whether it helps answer the question. */
export function relevanceQuestions(count: number): DecisionQuestions {
  const questions: Record<string, ReturnType<typeof yesNo>> = {};
  for (let n = 1; n <= Math.min(count, MAX_SECTIONS_JUDGED); n++) questions[sectionName(n)] = yesNo(sectionHelps(sectionName(n)));
  return questions;
}

/** The score of each of `count` sections, the probability of its yes; null for a section not judged, and for all of
 *  them when the model did not answer. */
export function relevanceScores(answers: DecisionAnswers | null, count: number): Array<number | null> {
  return Array.from({ length: count }, (_, i) => {
    const answer = answers?.[sectionName(i + 1)];
    return answer?.type === "noul" ? answer.probability : null;
  });
}

/** The sections of one report and the score of each (null: not judged, never cut). */
export interface JudgedReport {
  sections: readonly string[];
  scores: ReadonlyArray<number | null>;
}

/** The sections to cut, by report, so that `excess` characters go: the lowest scores first, the later section first
 *  between equal ones, never a section with no score nor the last one a report keeps. What a cut frees is counted on
 *  the report as prunedReport rebuilds it, its separators and its cut mark included, so the result fits. Fewer when
 *  the cuts allowed free less. */
export function sectionsToCut(reports: readonly JudgedReport[], excess: number): number[][] {
  const kept = reports.map((r) => r.sections.length);
  const cuts: number[][] = reports.map(() => []);
  const whole = reports.map((r) => r.sections.join(SECTION_SEPARATOR).length);
  const freedBy = reports.map(() => 0);
  const candidates = reports.flatMap((r, report) => r.sections.map((_, section) => ({ report, section, score: r.scores[section] ?? null })))
    .filter((c): c is { report: number; section: number; score: number } => c.score !== null)
    .sort((a, b) => a.score - b.score || b.report - a.report || b.section - a.section);
  for (const c of candidates) {
    if (freedBy.reduce((sum, n) => sum + n, 0) >= excess) break;
    if (kept[c.report] <= 1) continue;
    kept[c.report] -= 1;
    cuts[c.report].push(c.section);
    freedBy[c.report] = whole[c.report] - prunedReport(reports[c.report].sections, cuts[c.report]).length;
  }
  return cuts.map((list) => list.sort((a, b) => a - b));
}

/** A report once `cut` (section indexes) is taken out: the sections kept, in their order, then the mark that says how
 *  many went and what they cited; the report as it was when nothing is cut. */
export function prunedReport(sections: readonly string[], cutIndexes: readonly number[]): string {
  const gone = new Set(cutIndexes);
  const kept = sections.filter((_, i) => !gone.has(i));
  if (gone.size === 0) return sections.join(SECTION_SEPARATOR);
  const keptCited = new Set(reportCitations(kept.join(SECTION_SEPARATOR)));
  const cited = reportCitations(sections.filter((_, i) => gone.has(i)).join(SECTION_SEPARATOR)).filter((c) => !keptCited.has(c));
  const mark = reportSectionsCut(gone.size, cited.slice(0, MAX_CUT_CITATIONS), Math.max(0, cited.length - MAX_CUT_CITATIONS));
  return [...kept, mark].join(SECTION_SEPARATOR);
}
