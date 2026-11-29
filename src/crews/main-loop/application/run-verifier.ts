// The verifier's one act on the claims it is handed (docs/turn.md, "The verifier", ADR 0051): in its charter's mode,
// under its own system message, its cap of iterations; the claims are the user message. By `spawn_agent` the answer is
// the call's result; by verify_claims it is stored for the tool, which reads the verdicts out of it (verdict.ts). An act
// whose token budget ran out gives its wrap-up, marked as cut short; one stopped at its cap has nothing to keep, so the
// call is refused with what happened. A route, when given, is asked once for the profile and the thinking level of the
// act (route-agent.ts actRoute): the claims are what the pick reads.

import type { CrewMemory } from "../../../shared/application/ports.ts";
import { leaveChildOutcome } from "../../../shared/application/agents/child-agent.ts";
import { actRouted } from "../../../shared/application/agents/route-agent.ts";
import { MAX_BRIEF_CHARS } from "../../../shared/domain/agents/charter.ts";
import { budgetExhaustedAnswerOf, iterationsExhaustedOf } from "../../../shared/domain/llm-failure.ts";
import { parseFanOutInput } from "../domain/explore-parallel.ts";
import { VERIFY_KEY_PREFIX } from "../domain/verify-claims.ts";
import { VERIFIER_CHARTER } from "../domain/verifier-charter.ts";
import { VERIFY_CLAIMS_ACK } from "../domain/prompts.ts";
import { VERIFIER_SYSTEM } from "./prompts.ts";
import type { ExplorerDeps } from "./run-explorer.ts";
import {
  VERIFIER_CUT_SHORT, VERIFIER_NO_CLAIMS, VERIFIER_SLOT_REFUSAL, verifierInputTooLong, verifierOutOfIterations, verifierRunning,
} from "./messages.ts";

/** What the verifier's act runs over: the explorer's ports (its model, its log, its route). */
export type VerifierDeps = ExplorerDeps;

/** The verifier's verdicts on `input`, the claims; throws on an empty input, one over MAX_BRIEF_CHARS, or an act that
 *  used its iterations without an answer. */
export async function runVerifier(input: unknown, deps: VerifierDeps): Promise<string> {
  const claims = typeof input === "string" ? input.trim() : "";
  if (claims === "") throw new Error(VERIFIER_NO_CLAIMS);
  if (claims.length > MAX_BRIEF_CHARS) throw new Error(verifierInputTooLong(claims.length, MAX_BRIEF_CHARS));
  deps.log.info(verifierRunning(claims.length, VERIFIER_CHARTER.mode));
  const { profile, effort } = await actRouted(deps.route, { crew: VERIFIER_CHARTER.name, brief: claims });
  try {
    return await deps.llm.act(claims, {
      system: VERIFIER_SYSTEM,
      permissionMode: VERIFIER_CHARTER.mode,
      maxIterations: VERIFIER_CHARTER.maxIterations,
      ...(profile === null ? {} : { profile }),
      ...(effort === null ? {} : { effort }),
    });
  } catch (error) {
    const cut = budgetExhaustedAnswerOf(error);
    if (cut !== null) {
      deps.log.warn(VERIFIER_CUT_SHORT);
      return `${VERIFIER_CUT_SHORT}\n\n${cut.answer}`;
    }
    const stopped = iterationsExhaustedOf(error);
    if (stopped === null) throw error;
    const refusal = verifierOutOfIterations(stopped.iterations ?? VERIFIER_CHARTER.maxIterations);
    deps.log.warn(refusal);
    throw new Error(refusal);
  }
}

/**
 * The verifier's body, as the explorer's (run-explorer.ts runExplorerChild): a `spawn_agent` input gets its verdicts
 * as the call's result; the claims of verify_claims (a key the turn issued, under VERIFY_KEY_PREFIX) get their outcome
 * stored in the crew's memory under that key, and the child answers a short line. A slot (`slot`) takes the claims the
 * tool issued alone: any other input, a fan-out input a model wrote included, is refused, so a session rule on a spawn
 * of the verifier is never escaped through a slot's name. The verifier itself (`spawn_agent`) treats every input as
 * its claims and never takes a key, so a pending key copied into a spawn cannot take a slot's claims. `issued` takes
 * the key: one the crew issued runs one body; `live`, as the explorer's, keeps a retired key unwritten.
 */
export async function runVerifierChild(
  input: unknown, deps: VerifierDeps & { memory: CrewMemory; slot?: boolean; issued: (key: string) => boolean;
    live?: (key: string) => boolean },
): Promise<string> {
  if (deps.slot !== true) return await runVerifier(input, deps);
  const parsed = parseFanOutInput(input);
  const call = parsed !== null && parsed.key.startsWith(VERIFY_KEY_PREFIX) && deps.issued(parsed.key) ? parsed : null;
  if (call === null) throw new Error(VERIFIER_SLOT_REFUSAL);
  try {
    await leaveChildOutcome(deps.memory, call.key, undefined, () => runVerifier(call.brief, deps), () => deps.live?.(call.key) ?? true);
  } catch {
    // The failure is in the crew's memory, where the wait reads it; one the memory refused, the ended row tells.
  }
  return VERIFY_CLAIMS_ACK;
}
