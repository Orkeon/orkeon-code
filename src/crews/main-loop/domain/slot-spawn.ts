// The slots of the turn's fan-out tools (explore_parallel's explorers, verify_claims' verifiers) seen from a raw
// spawn_agent of the turn. The crew declares each slot read-only, so the host's gate lets such a spawn through as a
// read, and the slot's body then refuses it (child-act.ts runChildBody): the spawn would still cost one of the turn's
// spawns. Reading it before the runtime spawns keeps that spawn. The agent a spawn names (spawnedAgent) is what the
// turn's guard counts: the runtime runs a second spawn of an agent still running only after the first. Pure.

import { sameToolName } from "../../../shared/domain/agent-policy/permission.ts";
import { EXPLORER_SLOTS } from "./explore-parallel.ts";
import { VERIFIER_SLOTS } from "./verify-claims.ts";

/** The slot a call of `tool` on `input` spawns: its `agent` names one of the slots (any case, blanks around it
 *  aside); null for any other call, a spawn of the explorer or the verifier itself included. */
export function spawnedSlot(tool: string, input: unknown): string | null {
  const name = spawnedAgent(tool, input);
  if (name === null) return null;
  return [...EXPLORER_SLOTS, ...VERIFIER_SLOTS].find((slot) => slot.toLowerCase() === name) ?? null;
}

/** The agent a call of `tool` on `input` spawns, lower case, blanks around it aside; null for any other call, or a
 *  spawn whose `agent` is not a name. */
export function spawnedAgent(tool: string, input: unknown): string | null {
  if (!sameToolName(tool, "spawn_agent") || input === null || typeof input !== "object" || Array.isArray(input)) return null;
  const agent = (input as { agent?: unknown }).agent;
  if (typeof agent !== "string") return null;
  const name = agent.trim().toLowerCase();
  return name === "" ? null : name;
}
