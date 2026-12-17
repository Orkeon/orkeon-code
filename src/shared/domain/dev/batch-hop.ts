// What follows each answer of a batch's chain: its steps, then its audit, then on VALID its close; a GAPS verdict runs
// the batch again with the verdict as its correction, until GAPS_ROUNDS_MAX audits in GAPS since the last VALID. One
// rule for the two that chain a batch: the command's `completed`, one crew a hop (commands/_lib/dev/), and the batch
// agent of a parallel wave, every hop in its own process (dev-batches/application/run-wave.ts). Where they differ is
// said by what they hand in:
// - `spent`: a batch agent has one budget of tool calls for the whole chain, checked after each answer; run by the
//   command, each crew has its own, so nothing is handed in.
// - `gapsRounds`: the rounds are in the verdict file, which the driver of the plan reads; without them a GAPS ends the
//   chain, and its driver, or for one typed batch the person, takes it from there.
// Pure.
import { GAPS_ROUNDS_MAX } from "./verdict-format.ts";

export type BatchHopOutcome =
  /** The steps ran: the audit their answer names, with its input; null when they stopped before one. */
  | { after: "steps"; audit: Record<string, unknown> | null; spent?: boolean }
  /** The audit answered: its verdict, null when it wrote none. */
  | { after: "audit"; verdict: "VALID" | "GAPS" | null; gapsRounds?: number; spent?: boolean }
  | { after: "close"; committed: boolean; spent?: boolean };

export type BatchHop =
  | { to: "audit"; input: Record<string, unknown> }
  | { to: "close" }
  /** The batch again, the verdict's findings as its correction. */
  | { to: "correction" }
  | { to: "done" }
  /** The batch agent's budget ran out: nothing more runs. */
  | { to: "budget" }
  /** The chain ends without a close: its driver, or a person, decides. */
  | { to: "stop" };

export function nextBatchHop(outcome: BatchHopOutcome): BatchHop {
  // A commit made stands, whatever the budget.
  if (outcome.after === "close" && outcome.committed) return { to: "done" };
  if (outcome.spent === true) return { to: "budget" };
  if (outcome.after === "steps") return outcome.audit === null ? { to: "stop" } : { to: "audit", input: outcome.audit };
  if (outcome.after === "close") return { to: "stop" };
  if (outcome.verdict === "VALID") return { to: "close" };
  if (outcome.verdict === "GAPS" && outcome.gapsRounds !== undefined && outcome.gapsRounds < GAPS_ROUNDS_MAX) return { to: "correction" };
  return { to: "stop" };
}
