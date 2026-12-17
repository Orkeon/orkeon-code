// Dev workflow plans: the global plan `<CODE>-PLAN.md` and its batch sheets
// `<CODE>-PLAN-F<n>.md`, read line by line. Pure, no IO, never throws: a line that
// looks like a format line but does not match becomes a FormatProblem.
import { isBatchId } from "./artefacts.ts";
import {
  ASSUMPTION_BULLET, ASSUMPTION_ROW, ASSUMPTIONS_SECTION, BATCH_LINE, BATCH_PREFIX, BLOCKED_STATE, DEPENDS_ON, DONE_LINE, PLAN_TITLE, SHEET_TITLE,
  REPOSITORY_LINE, STEP_BOX, STEP_HEADING, SUMMARY_HEADING, TDD_LINE,
} from "./markers.ts";
import {
  batchWithoutRepository, malformedSummaryRow, malformedTddLine, repositoryInSingleCheckout, sheetRepositoryDiffers, tddLineOutsideStep, twoRepositoryLines, twoTddLines,
  unknownBatchLine, unknownRepository,
} from "./messages.ts";

export interface FormatProblem { line: number; message: string }
export type BatchState = { kind: "open" } | { kind: "done"; date: string } | { kind: "other"; text: string };
export interface PlanStepBox { number: number; text: string; done: boolean; line: number }
export interface PlanBatch {
  id: string; name: string; state: BatchState; steps: PlanStepBox[]; line: number;
  /** The repository it runs in, from its `**Repository**:` line (ADR 0054); absent without one. */
  repository?: string;
}
export interface SummaryRow { id: string; intent: string; ids: string; dependsOn: string[]; reason: string }
export interface GlobalPlan {
  prefix?: string; feature?: string; summary: SummaryRow[]; batches: PlanBatch[]; problems: FormatProblem[];
}
export interface TddTicks { red: boolean; green: boolean; cost: boolean; line: number }
export interface SheetStep { number: number; title: string; tdd: TddTicks | null; doneLine?: string; line: number }
export interface SheetAssumption { id: string; assumption: string; by: string }
export interface BatchSheet {
  prefix?: string; batch?: string; name?: string; doneDate?: string;
  dependsOn: string[]; steps: SheetStep[]; problems: FormatProblem[];
  /** The repository it runs in, from the `**Repository**:` line of `## Intent` (ADR 0054); absent without one. */
  repository?: string;
  /** The rows of `## Assumptions`, present when it holds one. */
  assumptions?: SheetAssumption[];
}
export interface SheetProgress { behaviourSteps: number; red: number; green: number; cost: number; complete: number }

// A row of `## Assumptions`: the table's `| H<n> | <text> | <by> |`, or the list line written before it.

export interface Line { text: string; line: number }

/**
 * The lines outside backtick fences, trimmed on the right, numbered from 1. A fence
 * opens on a run of three backticks or more and closes only on a line holding nothing
 * but a run at least as long, so a longer fence can quote a shorter one.
 */
export function unfencedLines(text: string): Line[] {
  const out: Line[] = [];
  let fence = 0; // length of the open fence, 0 outside one
  text.split(/\r?\n/).forEach((raw, i) => {
    const t = raw.trimEnd();
    const run = /^`{3,}/.exec(t.trimStart())?.[0].length ?? 0;
    if (fence === 0 && run > 0) { fence = run; return; }
    if (fence > 0) {
      if (run >= fence && t.trim().length === run) fence = 0;
      return;
    }
    out.push({ text: t, line: i + 1 });
  });
  return out;
}

function tableCells(line: string): string[] | null {
  const t = line.trim();
  if (!t.startsWith("|")) return null;
  return t.replace(/^\|+/, "").replace(/\|+$/, "").split("|").map((c) => c.trim());
}

function dependsList(value: string): string[] {
  const v = value.trim();
  if (v === "" || v === "—" || v === "-" || /^\[?none\]?\.?$/i.test(v)) return [];
  return v.replace(/\.$/, "").replace(/^\[/, "").replace(/\]$/, "").split(",").map((s) => s.trim()).filter((s) => s !== "");
}

const tick = (c: string): boolean => c === "x" || c === "X";

export function parseGlobalPlan(text: string): GlobalPlan {
  const plan: GlobalPlan = { summary: [], batches: [], problems: [] };
  let inSummary = false;
  let batch: PlanBatch | null = null;
  for (const { text: t, line } of unfencedLines(text)) {
    if (t.startsWith("#")) {
      batch = null;
      if (t.startsWith("## ")) inSummary = SUMMARY_HEADING.test(t);
      const title = PLAN_TITLE.exec(t);
      if (title && plan.prefix === undefined) { plan.prefix = title[1]; plan.feature = title[2]; continue; }
      if (t.startsWith("### Batch")) {
        const m = BATCH_LINE.exec(t);
        if (m) {
          const state: BatchState = m[4] ? { kind: "done", date: m[4] } : { kind: "open" };
          batch = { id: m[1], name: m[2], state, steps: [], line };
        } else {
          const p = BATCH_PREFIX.exec(t);
          const cut = p ? p[2].lastIndexOf(" — ") : -1;
          const stateText = p && cut >= 0 ? p[2].slice(cut + 3) : "";
          if (stateText !== BLOCKED_STATE) plan.problems.push({ line, message: unknownBatchLine(t) });
          if (p) batch = { id: p[1], name: cut >= 0 ? p[2].slice(0, cut) : p[2], state: { kind: "other", text: stateText }, steps: [], line };
        }
        if (batch) plan.batches.push(batch);
      }
      continue;
    }
    if (batch) {
      const repo = REPOSITORY_LINE.exec(t);
      if (repo) {
        if (batch.repository !== undefined) plan.problems.push({ line, message: twoRepositoryLines(`batch ${batch.id}`, t) });
        else batch.repository = repo[1].trim();
        continue;
      }
      const box = STEP_BOX.exec(t);
      if (box) { batch.steps.push({ number: Number(box[2]), text: box[3], done: tick(box[1]), line }); continue; }
    }
    if (inSummary) {
      const cells = tableCells(t);
      if (cells && isBatchId(cells[0])) {
        if (cells.length < 5) {
          plan.problems.push({ line, message: malformedSummaryRow(t) });
          continue;
        }
        plan.summary.push({
          id: cells[0], intent: cells[1], ids: cells[2], dependsOn: dependsList(cells[3]),
          reason: cells.slice(4).join(" | "),
        });
      }
    }
  }
  return plan;
}

export function parseBatchSheet(text: string): BatchSheet {
  const sheet: BatchSheet = { dependsOn: [], steps: [], problems: [] };
  let inIntent = false;
  let inAssumptions = false;
  let step: SheetStep | null = null;
  for (const { text: t, line } of unfencedLines(text)) {
    if (t.startsWith("#")) {
      step = null;
      if (t.startsWith("## ")) { inIntent = t === "## Intent"; inAssumptions = t === ASSUMPTIONS_SECTION; }
      const title = SHEET_TITLE.exec(t);
      if (title && sheet.prefix === undefined) {
        sheet.prefix = title[1];
        sheet.batch = title[2];
        sheet.name = title[3];
        if (title[5]) sheet.doneDate = title[5];
        continue;
      }
      const s = STEP_HEADING.exec(t);
      if (s) { step = { number: Number(s[1]), title: s[2], tdd: null, line }; sheet.steps.push(step); }
      continue;
    }
    if (inAssumptions) {
      const a = ASSUMPTION_ROW.exec(t) ?? ASSUMPTION_BULLET.exec(t);
      if (a) (sheet.assumptions ??= []).push({ id: a[1], assumption: a[2].trim(), by: a[3].trim() });
      continue;
    }
    if (inIntent) {
      const d = DEPENDS_ON.exec(t);
      if (d) { sheet.dependsOn = dependsList(d[1]); continue; }
      const repo = REPOSITORY_LINE.exec(t);
      if (repo) {
        if (sheet.repository !== undefined) sheet.problems.push({ line, message: twoRepositoryLines("the Intent", t) });
        else sheet.repository = repo[1].trim();
        continue;
      }
    }
    if (t.startsWith("TDD:")) {
      const m = TDD_LINE.exec(t);
      if (!m) { sheet.problems.push({ line, message: malformedTddLine(t) }); continue; }
      if (!step) { sheet.problems.push({ line, message: tddLineOutsideStep(t) }); continue; }
      if (step.tdd !== null) { sheet.problems.push({ line, message: twoTddLines(step.number) }); continue; }
      step.tdd = { red: tick(m[1]), green: tick(m[2]), cost: tick(m[3]), line };
      continue;
    }
    if (step && step.tdd === null && step.doneLine === undefined && DONE_LINE.test(t)) step.doneLine = t;
  }
  return sheet;
}

/**
 * The repository of each batch against the checkouts of the opened folder (ADR 0054): with repositories (`names`
 * not empty) every batch names one of them; with the folder as its one checkout (`names` empty) none names any.
 * `sheets`, by batch id, adds a check: a sheet that names a repository names its batch's in the plan.
 */
export function batchRepositoryProblems(
  plan: Pick<GlobalPlan, "batches">, names: readonly string[],
  sheets: ReadonlyMap<string, Pick<BatchSheet, "repository">> = new Map(),
): FormatProblem[] {
  const problems: FormatProblem[] = [];
  for (const b of plan.batches) {
    if (names.length === 0) {
      if (b.repository !== undefined) problems.push({ line: b.line, message: repositoryInSingleCheckout(b.id) });
    } else if (b.repository === undefined) {
      problems.push({ line: b.line, message: batchWithoutRepository(b.id, names) });
    } else if (!names.includes(b.repository)) {
      problems.push({ line: b.line, message: unknownRepository(b.id, b.repository, names) });
    }
    const onSheet = sheets.get(b.id)?.repository;
    if (onSheet !== undefined && onSheet !== (b.repository ?? "")) {
      problems.push({ line: b.line, message: sheetRepositoryDiffers(b.id, onSheet, b.repository ?? "") });
    }
  }
  return problems;
}

/** Behaviour steps = steps with a TDD line; a step under "Build and tests" carries none, so it never counts. */
export function sheetProgress(sheet: BatchSheet): SheetProgress {
  const p: SheetProgress = { behaviourSteps: 0, red: 0, green: 0, cost: 0, complete: 0 };
  for (const s of sheet.steps) {
    if (!s.tdd) continue;
    p.behaviourSteps++;
    if (s.tdd.red) p.red++;
    if (s.tdd.green) p.green++;
    if (s.tdd.cost) p.cost++;
    if (s.tdd.red && s.tdd.green && s.tdd.cost) p.complete++;
  }
  return p;
}
