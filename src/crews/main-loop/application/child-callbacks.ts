// The callbacks of every child act of the turn (docs/permissions.md, "How the gate reads them"): the explorer, the
// verifier, the writer, and the slots of explore_parallel and verify_claims. The runtime spawns these children without
// the turn's callback, so each act gets the shared guard of its own (tool-callbacks.ts memoryGuardCallbacks, the
// session's rules, the path arguments of the path lists), the writer its target's guard too. The gate folds a rule's
// argument since Orkeon #506; the guard still refuses a key spelled twice or otherwise outright, which the gate leaves
// to the mode under an allow rule, and holds the shared memory, which no rule of the gate covers. The turn's own act
// gets the same guard, and a spawn of a slot refused before it costs a spawn (turnCallbacks).

import type { ToolCallbacks } from "../../../shared/application/dev/tool-callbacks.ts";
import { memoryGuardCallbacks } from "../../../shared/application/dev/tool-callbacks.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { writerCallRefusal } from "../domain/writer-guard.ts";
import { spawnedSlot } from "../domain/slot-spawn.ts";
import { slotSpawnRefused } from "./messages.ts";

/**
 * The callbacks of a child act: a key a session rule or a path list reads, spelled otherwise or twice, is refused
 * (ruledInputKey); with a `writerTarget` (the writer's act), a call writerCallRefusal refuses (a write off the
 * target, a tool the writer is not given) is denied with the reason; then the shared memory's guard holds as it does
 * for the turn (a write under the memory's candidates or entries is refused).
 */
export function childCallbacks(
  memoryDir: () => Promise<string>, rules: readonly PermissionRule[], writerTarget?: string,
): Pick<ToolCallbacks, "forAct"> {
  const own = writerTarget === undefined ? undefined : (tool: string, input: unknown) => writerCallRefusal(writerTarget, tool, input);
  return memoryGuardCallbacks(memoryDir, rules, own);
}

/**
 * The callbacks of the turn's own act: those of a child act without a target, and a spawn_agent that names a slot of
 * explore_parallel or verify_claims (spawnedSlot) refused before the runtime spawns it, so it costs none of the turn's
 * spawns (the slot's body would refuse it anyway).
 */
export function turnCallbacks(memoryDir: () => Promise<string>, rules: readonly PermissionRule[]): Pick<ToolCallbacks, "forAct"> {
  return memoryGuardCallbacks(memoryDir, rules, (tool, input) => {
    const slot = spawnedSlot(tool, input);
    return slot === null ? null : slotSpawnRefused(slot);
  });
}
