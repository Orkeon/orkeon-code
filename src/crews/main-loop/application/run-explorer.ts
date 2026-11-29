// The explorer's one act on the brief a `spawn_agent` call hands it (docs/turn.md, "The explorer"): in its charter's
// mode, under its own system message, its cap of iterations. The answer is the call's result in the turn. An act whose
// token budget ran out gives its wrap-up, marked as cut short; one stopped at its cap has no answer to keep (the
// runtime's notice alone), so the call is refused with what happened and what to send instead. A route, when given, is
// asked once for the profile and the thinking level of the act (route-agent.ts actRoute, ADR 0039): the brief is what
// the pick reads.

import type { CrewMemory, Llm, Logger } from "../../../shared/application/ports.ts";
import { leaveChildOutcome } from "../../../shared/application/agents/child-agent.ts";
import { EXPLORE_KEY_PREFIX, parseFanOutInput } from "../domain/explore-parallel.ts";
import { EXPLORE_PARALLEL_ACK } from "../domain/prompts.ts";
import { actRouted } from "../../../shared/application/agents/route-agent.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import { MAX_BRIEF_CHARS } from "../../../shared/domain/agents/charter.ts";
import { EXPLORER_CHARTER } from "../domain/explorer-charter.ts";
import { EXPLORER_SYSTEM } from "./prompts.ts";
import { budgetExhaustedAnswerOf, iterationsExhaustedOf } from "../../../shared/domain/llm-failure.ts";
import {
  EXPLORER_CUT_SHORT, EXPLORER_EMPTY_BRIEF, EXPLORER_SLOT_REFUSAL, explorerBriefTooLong, explorerOutOfIterations, explorerRunning,
} from "./messages.ts";

export interface ExplorerDeps {
  llm: Pick<Llm, "act">;
  log: Logger;
  /** The route of the act to a cheaper profile and a thinking level; absent, it runs on the explorer's own. */
  route?: ActRoute;
}

/** The explorer's report on `input`, the brief; throws on an empty brief, one over MAX_BRIEF_CHARS, or an act that
 *  used its iterations without a report. */
export async function runExplorer(input: unknown, deps: ExplorerDeps): Promise<string> {
  const brief = typeof input === "string" ? input.trim() : "";
  if (brief === "") throw new Error(EXPLORER_EMPTY_BRIEF);
  if (brief.length > MAX_BRIEF_CHARS) throw new Error(explorerBriefTooLong(brief.length, MAX_BRIEF_CHARS));
  deps.log.info(explorerRunning(brief.length, EXPLORER_CHARTER.mode));
  const { profile, effort } = await actRouted(deps.route, { crew: EXPLORER_CHARTER.name, brief });
  try {
    return await deps.llm.act(brief, {
      system: EXPLORER_SYSTEM,
      permissionMode: EXPLORER_CHARTER.mode,
      maxIterations: EXPLORER_CHARTER.maxIterations,
      ...(profile === null ? {} : { profile }),
      ...(effort === null ? {} : { effort }),
    });
  } catch (error) {
    const cut = budgetExhaustedAnswerOf(error);
    if (cut !== null) {
      deps.log.warn(EXPLORER_CUT_SHORT);
      return `${EXPLORER_CUT_SHORT}\n\n${cut.answer}`;
    }
    const stopped = iterationsExhaustedOf(error);
    if (stopped === null) throw error;
    const refusal = explorerOutOfIterations(stopped.iterations ?? EXPLORER_CHARTER.maxIterations);
    deps.log.warn(refusal);
    throw new Error(refusal);
  }
}

/**
 * The explorer's body: a `spawn_agent` brief gets its report as the call's result (runExplorer); a brief of
 * explore_parallel (a key the turn issued: `issued`, under EXPLORE_KEY_PREFIX) gets its outcome, the report or the failure, stored in the crew's memory under the key its input
 * names (child-agent.ts leaveChildOutcome), and the child always answers a short line: the runtime hands that line
 * to the turn as the child's completion, so neither the report nor a failure reaches the turn twice. A slot of
 * explore_parallel (`slot`) takes the briefs the tool issued alone: an input that is not one, a fan-out input
 * a model wrote included (its key was never issued), is refused, so a session rule on a spawn of the explorer is never
 * escaped through a slot's name. The explorer itself (`spawn_agent`) treats every input as a lone brief and never
 * takes a key, so a pending key copied into a spawn cannot take a slot's brief. `issued` takes the key: one the crew
 * issued runs one body, a second spawn with it is refused. `live` says whether the key still is once the brief ran:
 * a fan-out that settled without it (its ceiling, a cancel) retired it, and the outcome is not written.
 */
export async function runExplorerChild(
  input: unknown, deps: ExplorerDeps & { memory: CrewMemory; slot?: boolean; issued: (key: string) => boolean;
    live?: (key: string) => boolean },
): Promise<string> {
  if (deps.slot !== true) return await runExplorer(input, deps);
  const parsed = parseFanOutInput(input);
  const call = parsed !== null && parsed.key.startsWith(EXPLORE_KEY_PREFIX) && deps.issued(parsed.key) ? parsed : null;
  if (call === null) throw new Error(EXPLORER_SLOT_REFUSAL);
  try {
    await leaveChildOutcome(deps.memory, call.key, undefined, () => runExplorer(call.brief, deps), () => deps.live?.(call.key) ?? true);
  } catch {
    // The failure is in the crew's memory, where the wait reads it; one the memory refused, the ended row tells.
  }
  return EXPLORE_PARALLEL_ACK;
}
