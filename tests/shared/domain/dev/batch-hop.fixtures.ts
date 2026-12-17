// The answers of a batch's chain, and what follows each.
import type { BatchHop, BatchHopOutcome } from "../../../../src/shared/domain/dev/batch-hop.ts";
import { GAPS_ROUNDS_MAX } from "../../../../src/shared/domain/dev/verdict-format.ts";

const INPUT = { batch: "F1", plan: "demo", mode: "fast" };

export const HOP_CASES: ReadonlyArray<{ name: string; outcome: BatchHopOutcome; expected: BatchHop }> = [
  { name: "audits a batch whose steps name their audit, its input as given", outcome: { after: "steps", audit: INPUT }, expected: { to: "audit", input: INPUT } },
  { name: "stops after steps that name no audit", outcome: { after: "steps", audit: null }, expected: { to: "stop" } },
  { name: "stops on the budget after the steps, an audit named or not", outcome: { after: "steps", audit: INPUT, spent: true }, expected: { to: "budget" } },
  { name: "closes a VALID batch", outcome: { after: "audit", verdict: "VALID" }, expected: { to: "close" } },
  { name: "closes no VALID batch whose budget is spent", outcome: { after: "audit", verdict: "VALID", spent: true }, expected: { to: "budget" } },
  { name: "stops after an audit that wrote no verdict", outcome: { after: "audit", verdict: null }, expected: { to: "stop" } },
  { name: "stops on a GAPS whose rounds are not known", outcome: { after: "audit", verdict: "GAPS" }, expected: { to: "stop" } },
  { name: "corrects a GAPS below the last round", outcome: { after: "audit", verdict: "GAPS", gapsRounds: GAPS_ROUNDS_MAX - 1 }, expected: { to: "correction" } },
  { name: "hands a GAPS of the last round to a person", outcome: { after: "audit", verdict: "GAPS", gapsRounds: GAPS_ROUNDS_MAX }, expected: { to: "stop" } },
  { name: "is done once the close committed, the budget spent or not", outcome: { after: "close", committed: true, spent: true }, expected: { to: "done" } },
  { name: "stops on a close that committed nothing", outcome: { after: "close", committed: false }, expected: { to: "stop" } },
  { name: "stops on the budget after a close that committed nothing", outcome: { after: "close", committed: false, spent: true }, expected: { to: "budget" } },
];
