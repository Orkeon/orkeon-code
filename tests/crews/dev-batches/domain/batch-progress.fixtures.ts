// The plans, sheets, verdict files and log entries batch-progress.ts is read over.
import type { BatchStop, PlanFiles } from "../../../../src/crews/dev-batches/domain/batch-progress.ts";
import type { BatchNode } from "../../../../src/crews/dev-batches/domain/wave-order.ts";
import type { BatchesLogEntry } from "../../../../src/shared/domain/dev/batches-state.ts";
import { AUDIT_UNFINISHED_GAP } from "../../../../src/shared/domain/dev/markers.ts";
import type { BatchSheet, GlobalPlan, PlanBatch, SummaryRow } from "../../../../src/shared/domain/dev/plan-format.ts";
import type { VerdictSection } from "../../../../src/shared/domain/dev/verdict-format.ts";

const planBatch = (id: string, done = false): PlanBatch =>
  ({ id, name: id, state: done ? { kind: "done", date: "2026-10-24" } : { kind: "open" }, steps: [], line: 1 });
const row = (id: string, dependsOn: string[]): SummaryRow => ({ id, intent: "", ids: "", dependsOn, reason: "" });
const plan = (batches: PlanBatch[], summary: SummaryRow[]): { plan: GlobalPlan } => ({ plan: { batches, summary, problems: [] } });
const sheet = (batch: string, over: Partial<BatchSheet> = {}): { batch: string; sheet: BatchSheet } =>
  ({ batch, sheet: { dependsOn: [], steps: [], problems: [], ...over } });

export const NODE_CASES: ReadonlyArray<{ name: string; files: Pick<PlanFiles, "plan" | "sheets">; expected: BatchNode[] }> = [
  { name: "holds no batch without a plan", files: { plan: null, sheets: [sheet("F1")] }, expected: [] },
  {
    name: "takes the summary row's dependencies over the sheet's",
    files: { plan: plan([planBatch("F2")], [row("F2", ["F1"])]), sheets: [sheet("F2", { dependsOn: ["F9"] })] },
    expected: [{ id: "F2", dependsOn: ["F1"], done: false }],
  },
  {
    name: "takes the sheet's dependencies when the summary has no row",
    files: { plan: plan([planBatch("F2")], []), sheets: [sheet("F2", { dependsOn: ["F1"] })] },
    expected: [{ id: "F2", dependsOn: ["F1"], done: false }],
  },
  {
    name: "reads a batch done off the plan, or off its sheet",
    files: { plan: plan([planBatch("F1", true), planBatch("F2")], []), sheets: [sheet("F2", { doneDate: "2026-10-24" })] },
    expected: [{ id: "F1", dependsOn: [], done: true }, { id: "F2", dependsOn: [], done: true }],
  },
];

const section = (verdict: VerdictSection["verdict"], gap?: string): VerdictSection => ({
  verdict, none: gap === undefined, validations: [], notRun: [], line: 1,
  rows: gap === undefined ? [] : [{ severity: "Blocking", axis: "Correctness", gap, evidence: "", expectedFix: "", line: 1 }],
});
/** F1's verdict file, its audits in order. */
export const audited = (...sections: VerdictSection[]): Pick<PlanFiles, "verdicts"> =>
  ({ verdicts: [{ batch: "F1", file: { sections, problems: [] } }] });
export const GAPS = section("GAPS", "a bug");
export const UNFINISHED = section("GAPS", AUDIT_UNFINISHED_GAP);
export const VALID = section("VALID");
export const RUNNING = section(null);
export const NOT_AUDITED = audited();

export const STOP_CASES: ReadonlyArray<{
  name: string; dev: Pick<PlanFiles, "verdicts">; after: readonly string[]; launched: number; expected: BatchStop;
}> = [
  { name: "reads the gaps of its audit", dev: audited(GAPS), after: ["→ correction"], launched: 0, expected: { kind: "gaps" } },
  {
    name: "reads an audit the budget stopped since the launch as gaps, its BLOCKED line aside",
    dev: audited(GAPS, UNFINISHED), after: ["dev-verify: BLOCKED — the budget"], launched: 1, expected: { kind: "gaps" },
  },
  {
    name: "keeps the BLOCKED line when the unfinished audit is older than the launch",
    dev: audited(UNFINISHED), after: ["dev-verify: BLOCKED — the gate"], launched: 1, expected: { kind: "blocked", reason: "the gate" },
  },
  { name: "reads the reason of a BLOCKED line", dev: NOT_AUDITED, after: ["x", " BLOCKED — step 1"], launched: 0, expected: { kind: "blocked", reason: "step 1" } },
  {
    name: "reads a VALID batch as not closed, what failed beside it",
    dev: audited(VALID), after: ["a", "✗ git commit failed"], launched: 0, expected: { kind: "not-closed", failed: "git commit failed" },
  },
  { name: "reads a VALID batch as not closed when nothing says why", dev: audited(VALID), after: [], launched: 0, expected: { kind: "not-closed" } },
  { name: "keeps the first line said when nothing explains the stop", dev: NOT_AUDITED, after: ["", " hello ", "x"], launched: 0, expected: { kind: "unexplained", said: "hello" } },
  { name: "explains nothing when the chain answered nothing", dev: NOT_AUDITED, after: [], launched: 0, expected: { kind: "unexplained" } },
];

const entry = (event: string, detail: string, batch?: string): BatchesLogEntry =>
  ({ date: "2026-10-24", time: "09:00", event, detail, line: 1, ...(batch === undefined ? {} : { batch }) });

/** F1 merged twice, F2 launched only. */
export const LOG: readonly BatchesLogEntry[] = [
  entry("launched", "audits 0", "F1"), entry("merged", "1111111", "F1"), entry("launched", "audits 0", "F2"),
  entry("merged", "2222222 by hand", "F1"), entry("closed", ""),
];

export const LAUNCH_DETAILS: ReadonlyArray<{ detail: string; audits: number }> = [
  { detail: "audits 2", audits: 2 },
  { detail: "demo-F2 audits 3", audits: 3 },
  { detail: "round 2, audits 1 — correction: x", audits: 1 },
  { detail: "", audits: Number.POSITIVE_INFINITY },
];
