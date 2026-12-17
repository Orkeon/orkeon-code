// Where each batch of a plan stands, read off what its files and the run's log hold: what it waits for and whether it is
// done, the audits it had, what came of the chain that ran it, the commits the log names. Pure.
import type { BatchesLogEntry } from "../../../shared/domain/dev/batches-state.ts";
import type { BatchSheet, GlobalPlan } from "../../../shared/domain/dev/plan-format.ts";
import { isUnfinishedSection, lastVerdict } from "../../../shared/domain/dev/verdict-format.ts";
import type { VerdictFile } from "../../../shared/domain/dev/verdict-format.ts";
import { AUDITS_DETAIL } from "./markers.ts";
import type { BatchNode } from "./wave-order.ts";

/** The files of a work code this module reads (a DevCode is one). */
export interface PlanFiles {
  plan: { plan: GlobalPlan } | null;
  sheets: ReadonlyArray<{ batch: string; sheet: BatchSheet }>;
  verdicts: ReadonlyArray<{ batch: string; file: VerdictFile }>;
}

/** A batch with the commit its close made: "" when the log names none. */
export interface MergedBatch { batch: string; hash: string }

/** The batches as the order sees them: their dependencies (the summary row's, else the sheet's) and whether done. */
export function batchNodes(dev: Pick<PlanFiles, "plan" | "sheets">): BatchNode[] {
  const plan = dev.plan?.plan;
  if (!plan) return [];
  return plan.batches.map((b) => {
    const row = plan.summary.find((r) => r.id === b.id);
    const sheet = dev.sheets.find((s) => s.batch === b.id)?.sheet;
    return {
      id: b.id,
      dependsOn: row !== undefined ? row.dependsOn : sheet?.dependsOn ?? [],
      done: b.state.kind === "done" || sheet?.doneDate !== undefined,
    };
  });
}

type Verdicts = Pick<PlanFiles, "verdicts">;

/** The verdict of the batch's latest audit section; null while that audit has written none (it may still run). */
export function latestVerdict(dev: Verdicts, batch: string): string | null {
  return dev.verdicts.filter((v) => v.batch === batch).at(-1)?.file.sections.at(-1)?.verdict ?? null;
}

/** The audits (dated sections) of the batch's verdict file now. */
export function auditsOf(dev: Verdicts, batch: string): number {
  return dev.verdicts.filter((v) => v.batch === batch).reduce((n, v) => n + v.file.sections.length, 0);
}

/** The audits a launch line recorded; a line without the count (an older log) counts every audit as before it. */
export function auditsAtLaunch(detail: string): number {
  const m = AUDITS_DETAIL.exec(detail);
  return m === null ? Number.POSITIVE_INFINITY : Number(m[1]);
}

/** What came of a batch its chain ran and did not close. */
export type BatchStop =
  /** Its audit found gaps, or the budget stopped it. */
  | { kind: "gaps" }
  /** A stop the chain named, its reason. */
  | { kind: "blocked"; reason: string }
  /** VALID, its close not made: what failed, when the chain said it. */
  | { kind: "not-closed"; failed?: string }
  /** No verdict and no reason: the first line the chain answered, if any. */
  | { kind: "unexplained"; said?: string };

/** What came of `batch`: `after` is the last lines its chain answered, `launched` the audits its verdict file held at
 *  its launch. */
export function stopOf(dev: Verdicts, batch: string, after: readonly string[], launched: number): BatchStop {
  const files = dev.verdicts.filter((v) => v.batch === batch);
  const latest = files.at(-1)?.file.sections.at(-1);
  // An audit the budget stopped since the launch wrote a GAPS verdict and answered BLOCKED: it is a round of GAPS,
  // relaunched without a correction (its resume audits the batch again), counted toward the rounds a human takes.
  if (latest?.verdict === "GAPS" && isUnfinishedSection(latest) && auditsOf(dev, batch) > launched) return { kind: "gaps" };
  const said = after.map((l) => l.trim());
  // The audit's own BLOCKED line too, for any other stop it names.
  const blocked = said.map((l) => l.replace(/^dev-verify: (?=BLOCKED)/, "")).find((l) => l.startsWith("BLOCKED"));
  if (blocked !== undefined) return { kind: "blocked", reason: blocked.replace(/^BLOCKED\s*—?\s*/, "") };
  const last = files.at(-1);
  const verdict = last === undefined ? undefined : lastVerdict(last.file)?.verdict;
  if (verdict === "GAPS") return { kind: "gaps" };
  if (verdict === "VALID") {
    const failed = said.find((l) => l.startsWith("✗"))?.replace(/^✗\s*/, "");
    return { kind: "not-closed", ...(failed === undefined ? {} : { failed }) };
  }
  const first = said.find((l) => l !== "");
  return { kind: "unexplained", ...(first === undefined ? {} : { said: first }) };
}

/** The batches the log merged, each with its last commit. */
export function mergedOf(entries: readonly BatchesLogEntry[]): MergedBatch[] {
  const out = new Map<string, string>();
  for (const e of entries) if (e.batch !== undefined && e.event === "merged") out.set(e.batch, e.detail.split(" ")[0] ?? "");
  return [...out].map(([batch, hash]) => ({ batch, hash }));
}

/** Every batch of the plan in its order, with the commit the log names (none for one closed before the run). */
export function everyDone(order: readonly string[], merged: readonly MergedBatch[]): MergedBatch[] {
  return order.map((batch) => merged.find((m) => m.batch === batch) ?? { batch, hash: "" });
}
