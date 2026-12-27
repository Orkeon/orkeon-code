// The thinking level a routed act is sent, by the level in place and the level picked.
import type { EffortLevel } from "../../../../src/shared/domain/agent-policy/behavior-flags.ts";

export const ROUTED_EFFORT_FLAG_CASES: readonly {
  name: string; inPlace: EffortLevel | null; picked: EffortLevel | null; thinking: EffortLevel | null;
}[] = [
  { name: "takes a level picked under the one in place", inPlace: "high", picked: "low", thinking: "low" },
  { name: "takes a level picked equal to the one in place", inPlace: "high", picked: "high", thinking: "high" },
  { name: "keeps the level in place when the pick is above it", inPlace: "medium", picked: "xhigh", thinking: "medium" },
  { name: "takes the level picked when none is in place", inPlace: null, picked: "max", thinking: "max" },
  { name: "keeps the level in place when none is picked", inPlace: "high", picked: null, thinking: "high" },
];
