// The budget of one /dev-batches run (temp/02 G-29): code reads the plan, its sheets, verdicts and log,
// runs a few git commands, and at most one review of the next batch (NEXT_BATCH_REVIEWER_CHARTER's 8 iterations,
// about 3 tool calls each, inline: no child) plus its extract call; the close of the plan adds a push and
// the pull request. 60 + 40 file and git calls = 100; 120 leaves a margin. Pure.
//
// A parallel wave (`concurrency` above 1): each batch agent is run by `crew.runAgent` under its own budget (the
// runtime's since Orkeon/orkeon#189): batchLimits, its tool calls, wall time and context tokens. Its tool calls are also
// counted in code, by the spend guard that denies past the same limit, so the act ends and the batch says what is
// left before the runtime would stop it; the runtime's bound is what holds its context tokens. Not charged to the driver's. The driver waits for the wave: its wall time adds the largest batch's and a margin, not their sum.
// Its own work grows with each batch of a wave: one review of its sheet (about 60 calls, as above) and the batch's
// git and file calls (its worktree made or reused, the seed's reads and writes, the log, the merge and its rebase,
// the harvest, the removal: about 16, 20 counted), so its tool calls and context tokens add that much per batch.
// No batch spawns and runAgent checks no depth: no delegationDepth (StepBudget).
import type { StepBudget } from "../../../shared/domain/dev/step-budget.ts";
import { STEP_BUDGETS, TOKENS_PER_CALL } from "../../../shared/domain/dev/step-budget.ts";
import { CLOSE_BUDGET, MAX_STEPS, implementBudget } from "../../dev-implement/domain/implement-budget.ts";

export const BATCHES_BUDGET: StepBudget = { toolCalls: 120, wallTime: 1800, contextTokens: 200_000 };

/** One batch of a wave, for the driver: the review of its sheet, and its git and file calls. */
export const WAVE_REVIEW_CALLS = 60;
export const WAVE_BATCH_CALLS = 20;

/** The most batches a wave runs at once, which /dev-batches checks too: the driver's budget counts no more. */
export const MAX_WAVE = 4;

/** The driver's time beyond its own and the longest batch's: the harvest, the merges, the removals. */
export const WAVE_MARGIN_SECONDS = 600;

export interface BatchLimits { toolCalls: number; wallTime: number; contextTokens: number }

/** One batch of a wave: its implement run sized to `steps`, its audit and its close, summed; the budget of its run. */
export function batchLimits(steps: unknown): BatchLimits {
  const implement = implementBudget({ steps });
  const verify = STEP_BUDGETS["dev-verify"];
  return {
    toolCalls: implement.toolCalls + verify.toolCalls + CLOSE_BUDGET.toolCalls,
    wallTime: implement.wallTime + verify.wallTime + CLOSE_BUDGET.wallTime,
    contextTokens: implement.contextTokens + verify.contextTokens + CLOSE_BUDGET.contextTokens,
  };
}

/** The driver's budget for a run of `concurrency` batches at once (the steps of a wave's batches are not known when
 *  the crew is built: the largest a batch can be sized to counts). `wave` true: the run drives a wave even of one batch,
 *  as in a folder of several repositories, where every batch runs in a batch agent under a worktree (ADR 0054). */
export function driverBudget(concurrency: unknown, wave: unknown = false): StepBudget {
  // Whole batches: the runtime refuses a limit that is not a whole number (Orkeon #436), 2.7 × 80 calls is not one.
  // No more than a wave holds: a huge count would make a limit that is not finite, which the runtime refuses too.
  const asked = Math.min(MAX_WAVE, Math.floor(typeof concurrency === "number" ? concurrency : Number(concurrency)));
  const waved = wave === true || wave === "true";
  const n = waved && !(Number.isFinite(asked) && asked > 1) ? 1 : asked;
  if (!(Number.isFinite(n) && (n > 1 || waved))) return BATCHES_BUDGET;
  const calls = n * (WAVE_REVIEW_CALLS + WAVE_BATCH_CALLS);
  return {
    ...BATCHES_BUDGET,
    toolCalls: BATCHES_BUDGET.toolCalls + calls,
    contextTokens: BATCHES_BUDGET.contextTokens + calls * TOKENS_PER_CALL,
    wallTime: BATCHES_BUDGET.wallTime + batchLimits(MAX_STEPS).wallTime + WAVE_MARGIN_SECONDS,
  };
}
