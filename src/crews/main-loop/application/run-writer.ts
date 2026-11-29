// The writer's one act on the brief a `spawn_agent` call hands it (docs/turn.md, "The writer"): the target its brief
// names, then one act in its charter's mode, under its own system message and its cap of iterations, over an Llm whose
// callback refuses every write but the target's. The runtime runs one writer at a time: the instances of one agent
// run one after the other, so a second spawn waits for the first's summary. Its summary is the call's result in the
// turn. A route, when given, is asked once for the profile and the thinking level
// of the act (route-agent.ts actRoute, ADR 0039), as the explorer's is.

import type { Llm, Logger } from "../../../shared/application/ports.ts";
import type { ToolCallbacks } from "../../../shared/application/dev/tool-callbacks.ts";
import { onceMemoryDir } from "../../../shared/application/dev/tool-callbacks.ts";
import { memoryDenyText } from "../../../shared/application/dev/tool-call-policy.ts";
import { memoryGuardFailed } from "../../../shared/application/dev/prompts.ts";
import { actRouted } from "../../../shared/application/agents/route-agent.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import type { HostSource } from "../../../shared/application/host-context.ts";
import { IDENTITY_HOST } from "../../../shared/domain/host-layout.ts";
import { MAX_BRIEF_CHARS } from "../../../shared/domain/agents/charter.ts";
import { memoryWriteRefusal } from "../../../shared/domain/shared-memory/layout.ts";
import { budgetExhaustedAnswerOf, iterationsExhaustedOf } from "../../../shared/domain/llm-failure.ts";
import { WRITER_TARGET_FIELD } from "../domain/markers.ts";
import { WRITER_CHARTER } from "../domain/writer-charter.ts";
import { writerCallRefusal, writerTargetOf } from "../domain/writer-guard.ts";
import { WRITER_SYSTEM } from "./prompts.ts";
import {
  WRITER_CUT_SHORT, WRITER_EMPTY_BRIEF, writerBriefTooLong, writerNoTarget, writerOutOfIterations, writerRunning,
} from "./messages.ts";

export interface WriterDeps {
  /** The Llm of the act, its callback refusing every write but `target`'s (writerCallbacks). */
  llmFor: (target: string) => Pick<Llm, "act">;
  log: Logger;
  /** The host's paths, so a target in the host's spelling is read as its virtual path; absent, the identity. */
  host?: HostSource;
  /** The route of the act to a cheaper profile and a thinking level; absent, it runs on the writer's own. */
  route?: ActRoute;
}

/**
 * The callbacks of the writer's act: a call writerCallRefusal refuses (a write off the target, a tool the writer is not
 * given) is denied with the reason, then the shared memory's guard holds as it does for the turn (a target under the
 * memory's candidates or entries is refused too).
 */
export function writerCallbacks(target: string, memoryDir: () => Promise<string>): Pick<ToolCallbacks, "forAct"> {
  const dir = onceMemoryDir(memoryDir);
  return {
    forAct() {
      return {
        async onToolCall(call) {
          const off = writerCallRefusal(target, call.name, call.input);
          if (off !== null) return { deny: off };
          try {
            const why = memoryWriteRefusal(await dir(), call.name, call.input);
            return why === null ? "allow" : { deny: memoryDenyText(why) };
          } catch (e) {
            return { deny: memoryGuardFailed(String((e as Error)?.message ?? e)) };
          }
        },
        async onToolResult() { return undefined; },
      };
    },
  };
}

/** The writer's summary of what it wrote at the target `input` (the brief) names; throws on an empty brief, one over
 *  MAX_BRIEF_CHARS, one that names no target under /workspace, or an act that used its iterations without a summary. */
export async function runWriter(input: unknown, deps: WriterDeps): Promise<string> {
  const brief = typeof input === "string" ? input.trim() : "";
  if (brief === "") throw new Error(WRITER_EMPTY_BRIEF);
  if (brief.length > MAX_BRIEF_CHARS) throw new Error(writerBriefTooLong(brief.length, MAX_BRIEF_CHARS));
  const layout = deps.host === undefined ? IDENTITY_HOST : (await deps.host()).layout;
  const target = writerTargetOf(brief, layout);
  if (target === null) throw new Error(writerNoTarget(WRITER_TARGET_FIELD));
  try {
    deps.log.info(writerRunning(target, brief.length, WRITER_CHARTER.mode));
    const { profile, effort } = await actRouted(deps.route, { crew: WRITER_CHARTER.name, brief });
    return await deps.llmFor(target).act(brief, {
      system: WRITER_SYSTEM,
      permissionMode: WRITER_CHARTER.mode,
      maxIterations: WRITER_CHARTER.maxIterations,
      ...(profile === null ? {} : { profile }),
      ...(effort === null ? {} : { effort }),
    });
  } catch (error) {
    const cut = budgetExhaustedAnswerOf(error);
    if (cut !== null) {
      deps.log.warn(WRITER_CUT_SHORT);
      return `${WRITER_CUT_SHORT}\n\n${cut.answer}`;
    }
    const stopped = iterationsExhaustedOf(error);
    if (stopped === null) throw error;
    const refusal = writerOutOfIterations(stopped.iterations ?? WRITER_CHARTER.maxIterations, target);
    deps.log.warn(refusal);
    throw new Error(refusal);
  }
}
