// The callbacks of every child act of the turn (docs/permissions.md, "How the gate reads them"): the explorer, the
// verifier, the writer, and the slots of explore_parallel and verify_claims. The runtime spawns these children without
// the turn's callback, so each act gets the shared guard of its own (tool-callbacks.ts memoryGuardCallbacks, the
// session's rules, the path arguments of the path lists), the writer its target's guard too. The gate folds a rule's
// argument since Orkeon #506; the guard still refuses a key spelled twice or otherwise outright, which the gate leaves
// to the mode under an allow rule, and holds the shared memory, which no rule of the gate covers. The turn's own act
// gets the same guard, a spawn of a slot refused before it costs a spawn, and a second spawn of an agent still
// running refused, where the runtime would make it wait for the first, and its eighth read of its own in an act
// followed by a reminder to brief the rest and group its reads (turnCallbacks).

import type { ActCallbacks, ToolCallbacks } from "../../../shared/application/dev/tool-callbacks.ts";
import { memoryGuardCallbacks, shownText } from "../../../shared/application/dev/tool-callbacks.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { writerCallRefusal } from "../domain/writer-guard.ts";
import { isOwnRead, remindsAt } from "../domain/own-reads.ts";
import { spawnedAgent, spawnedSlot } from "../domain/slot-spawn.ts";
import { ownReadsReminder } from "./prompts.ts";
import { slotSpawnRefused, spawnRunning } from "./messages.ts";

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
 * spawns (the slot's body would refuse it anyway). A spawn_agent of an agent a spawn of the act still runs is refused
 * too: the runtime judges every call of a message before it runs any (onToolCall in call order), then runs the
 * read-only spawns together, where the second of one agent waits for the first (one instance of an agent at a time):
 * explore_parallel runs such briefs at once. An agent counts as running from the call let through to its result; a spawn refused after this callback
 * (the gate, the operator) leaves it counted for the act, and the refusal then names explore_parallel. The turn's own
 * reads are counted per act (own-reads.ts): the result of the one that reaches the threshold carries a reminder, once,
 * to brief what is left (where the `explorer` is offered) and send independent reads in one message, added to what
 * the guard showed for that result.
 */
export function turnCallbacks(
  memoryDir: () => Promise<string>, rules: readonly PermissionRule[], explorer: boolean,
): Pick<ToolCallbacks, "forAct"> {
  const guarded = memoryGuardCallbacks(memoryDir, rules, (tool, input) => {
    const slot = spawnedSlot(tool, input);
    return slot === null ? null : slotSpawnRefused(slot);
  });
  return {
    forAct(mode, gateEnabled): ActCallbacks {
      const act = guarded.forAct(mode, gateEnabled);
      const running = new Map<string, number>();
      let reads = 0;
      return {
        async onToolCall(call) {
          const verdict = await act.onToolCall(call);
          const agent = spawnedAgent(call.name, call.input);
          if (verdict !== "allow" || agent === null) return verdict;
          if ((running.get(agent) ?? 0) > 0) return { deny: spawnRunning(agent) };
          running.set(agent, 1);
          return verdict;
        },
        async onToolResult(call, result) {
          const agent = spawnedAgent(call.name, call.input);
          if (agent !== null) running.delete(agent);
          const shown = await act.onToolResult(call, result);
          if (!isOwnRead(call.name) || !remindsAt(++reads)) return shown;
          const text = shown ? shown.context : shownText(result);
          return { context: `${text}\n\n${ownReadsReminder(reads, explorer)}` };
        },
      };
    },
  };
}
