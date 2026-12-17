// The `effort` input of a headless turn, on an empty session, and what the act receives.
import { describeActiveFlags, resolveBehaviorFlags } from "../../../../src/shared/domain/agent-policy/behavior-flags.ts";

/** An input effort and the act's options it leads to: the iteration cap, and the level sent (none when undefined). */
export const EFFORT_INPUT_ACT_CASES: readonly {
  name: string; effort?: unknown; act: { maxIterations: number; effort: string | undefined };
}[] = [
  { name: "gives the act 80 iterations and effort high when the input names high", effort: "high", act: { maxIterations: 80, effort: "high" } },
  { name: "keeps 40 iterations and sends no effort without the input", act: { maxIterations: 40, effort: undefined } },
  { name: "keeps 40 iterations and sends no effort when the input names no level", effort: "extreme", act: { maxIterations: 40, effort: undefined } },
];

/** The flags line of a turn whose input names high. */
export const INPUT_HIGH_FLAGS_LINE =
  `info: turn flags (effort from the input) — ${describeActiveFlags(resolveBehaviorFlags({ effort: "high" }))}`;
