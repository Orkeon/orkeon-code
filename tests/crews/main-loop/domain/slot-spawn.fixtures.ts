// The calls spawnedSlot reads: a spawn_agent of a slot of either fan-out tool, and the calls that spawn none.
import { EXPLORER_SLOTS } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { VERIFIER_SLOTS } from "../../../../src/crews/main-loop/domain/verify-claims.ts";

export const SLOT_SPAWN_CASES: ReadonlyArray<{ name: string; tool: string; input: unknown; slot: string | null }> = [
  { name: "reads a spawn of a slot of explore_parallel", tool: "spawn_agent", input: { agent: EXPLORER_SLOTS[0], input: "survey" }, slot: EXPLORER_SLOTS[0] },
  { name: "reads a spawn of a slot of verify_claims", tool: "spawn_agent", input: { agent: VERIFIER_SLOTS[1], input: "c1: a" }, slot: VERIFIER_SLOTS[1] },
  { name: "reads a slot named in another case, blanks around it", tool: "Spawn_Agent", input: { agent: ` ${EXPLORER_SLOTS[1].toUpperCase()} ` }, slot: EXPLORER_SLOTS[1] },
  { name: "reads no slot in a spawn of the explorer itself", tool: "spawn_agent", input: { agent: "explorer", input: "survey" }, slot: null },
  { name: "reads no slot in a spawn of the verifier itself", tool: "spawn_agent", input: { agent: "verifier", input: "c1: a" }, slot: null },
  { name: "reads no slot in another tool's call", tool: "file_read", input: { agent: EXPLORER_SLOTS[0] }, slot: null },
  { name: "reads no slot in an input that is not an object", tool: "spawn_agent", input: EXPLORER_SLOTS[0], slot: null },
];

/** The calls spawnedAgent reads: the agent of a spawn_agent, and the calls that name none. */
export const SPAWNED_AGENT_CASES: ReadonlyArray<{ name: string; tool: string; input: unknown; agent: string | null }> = [
  { name: "reads the agent of a spawn of the explorer", tool: "spawn_agent", input: { agent: "explorer", input: "survey" }, agent: "explorer" },
  { name: "reads an agent named in another case, blanks around it", tool: "Spawn_Agent", input: { agent: " Writer " }, agent: "writer" },
  { name: "reads no agent in a blank name", tool: "spawn_agent", input: { agent: "  " }, agent: null },
  { name: "reads no agent in another tool's call", tool: "file_read", input: { agent: "explorer" }, agent: null },
  { name: "reads no agent in an input that is not an object", tool: "spawn_agent", input: "explorer", agent: null },
];
