// The route of the turn's own act: what the pick answers and what the act receives.
import type { Routed } from "../../../../src/shared/application/agents/route-agent.ts";

/** A pick that moves the act to the profile `small` and leaves the level in place. */
export const MOVED_TO_SMALL: Routed = { profile: "small", effort: null };

/** The level a pick answers beside the turn's `effort` input, and the level the act is sent. */
export const ROUTED_EFFORT_CASES: readonly { name: string; input?: string; picked: Routed["effort"]; sent: string | undefined }[] = [
  { name: "sends the level picked when it is under the input's", input: "high", picked: "low", sent: "low" },
  { name: "keeps the input's level when the pick is above it", input: "medium", picked: "max", sent: "medium" },
  { name: "sends the level picked when no level is in place", picked: "low", sent: "low" },
  { name: "sends the input's level when the pick answers none", input: "high", picked: null, sent: "high" },
];
