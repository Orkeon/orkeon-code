// The checks of the pruning of explore_parallel's joined reports made of more than one assertion.
import { ok } from "node:assert";

import type { JudgedReport } from "../../../../src/crews/main-loop/domain/report-pruning.ts";
import { prunedReport } from "../../../../src/crews/main-loop/domain/report-pruning.ts";

/** The reports rebuilt with `cuts` taken out are `excess` characters shorter at least than they were whole. */
export function assertCutsFreeTheExcess(reports: readonly JudgedReport[], cuts: readonly number[][], excess: number): void {
  const whole = reports.reduce((n, r) => n + prunedReport(r.sections, []).length, 0);
  const pruned = reports.reduce((n, r, i) => n + prunedReport(r.sections, cuts[i]).length, 0);
  ok(whole - pruned >= excess, `the cuts ${JSON.stringify(cuts)} free ${whole - pruned} characters, short of ${excess}`);
}
