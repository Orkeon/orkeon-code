// The callbacks of every child act of the turn (docs/permissions.md, "How the gate reads them"): the explorer, the
// verifier, the writer, and the slots of explore_parallel and verify_claims. The host's gate reads a session rule's
// argument as spelled, and the runtime spawns these children without the turn's callback: a child built without one
// would honour `{"Path": …}` past a rule on `path`. Each act gets the shared guard (tool-callbacks.ts
// memoryGuardCallbacks, the session's rules, the path arguments of the path lists), the writer its target's guard too.

import type { ToolCallbacks } from "../../../shared/application/dev/tool-callbacks.ts";
import { memoryGuardCallbacks } from "../../../shared/application/dev/tool-callbacks.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { writerCallRefusal } from "../domain/writer-guard.ts";

/**
 * The callbacks of a child act: a key spelled so the gate would miss what a session rule or a path list reads is
 * refused (ruledInputKey); with a `writerTarget` (the writer's act), a call writerCallRefusal refuses (a write off the
 * target, a tool the writer is not given) is denied with the reason; then the shared memory's guard holds as it does
 * for the turn (a write under the memory's candidates or entries is refused).
 */
export function childCallbacks(
  memoryDir: () => Promise<string>, rules: readonly PermissionRule[], writerTarget?: string,
): Pick<ToolCallbacks, "forAct"> {
  const own = writerTarget === undefined ? undefined : (tool: string, input: unknown) => writerCallRefusal(writerTarget, tool, input);
  return memoryGuardCallbacks(memoryDir, rules, own);
}
