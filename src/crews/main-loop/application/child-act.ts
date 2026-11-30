// The one act of a read-only child of the turn (the explorer, the verifier) on what it is handed, and its body on a slot
// of the fan-out tool that runs it (explore_parallel, verify_claims), by kind (run-explorer.ts, run-verifier.ts): in its
// charter's mode, under its own system message, its cap of iterations. An act whose token budget ran out gives its
// wrap-up, marked as cut short; one stopped at its cap has no answer to keep (the runtime's notice alone), so the call
// is refused with what happened. A route, when given, is asked once for the profile and the thinking level of the act
// (route-agent.ts actRoute, ADR 0039): the input is what the pick reads.

import type { CrewMemory, Llm, Logger } from "../../../shared/application/ports.ts";
import { leaveChildOutcome } from "../../../shared/application/agents/child-agent.ts";
import { actRouted } from "../../../shared/application/agents/route-agent.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import type { Charter } from "../../../shared/domain/agents/charter.ts";
import { MAX_BRIEF_CHARS } from "../../../shared/domain/agents/charter.ts";
import { budgetExhaustedAnswerOf, iterationsExhaustedOf } from "../../../shared/domain/llm-failure.ts";
import { parseFanOutInput } from "../domain/explore-parallel.ts";
import { slotRetired } from "./messages.ts";

export interface ChildActDeps {
  llm: Pick<Llm, "act">;
  log: Logger;
  /** The route of the act to a cheaper profile and a thinking level; absent, it runs on the child's own. */
  route?: ActRoute;
}

/** What a child's body runs over on top of its act: the crew's memory its outcome goes to, whether it is a slot of the
 *  fan-out, the issued keys it takes (`issued`), the keys still live once it ran (`live`) and whether its run was
 *  cancelled (`cancelled`). */
export type ChildBodyDeps = ChildActDeps & {
  memory: CrewMemory; slot?: boolean; issued: (key: string) => boolean; live?: (key: string) => boolean;
  cancelled?: () => boolean;
};

/** What sets one kind of child apart: its charter, its system message and the lines it logs or refuses with. */
export interface ChildActKind {
  charter: Pick<Charter, "name" | "mode" | "maxIterations">;
  system: string;
  empty: string;
  tooLong: (length: number, max: number) => string;
  running: (length: number, mode: string) => string;
  cutShort: string;
  outOfIterations: (iterations: number) => string;
}

/** What sets one kind's slot apart: the prefix of the keys its tool issues, its refusal of any other input, its ack. */
export interface ChildSlotKind {
  prefix: string;
  refusal: string;
  ack: string;
}

/** The child's answer on `input`; throws on an empty input, one over MAX_BRIEF_CHARS, or an act that used its
 *  iterations without an answer. */
export async function runChildAct(input: unknown, deps: ChildActDeps, kind: ChildActKind): Promise<string> {
  const text = typeof input === "string" ? input.trim() : "";
  if (text === "") throw new Error(kind.empty);
  if (text.length > MAX_BRIEF_CHARS) throw new Error(kind.tooLong(text.length, MAX_BRIEF_CHARS));
  deps.log.info(kind.running(text.length, kind.charter.mode));
  const { profile, effort } = await actRouted(deps.route, { crew: kind.charter.name, brief: text });
  try {
    return await deps.llm.act(text, {
      system: kind.system,
      permissionMode: kind.charter.mode,
      maxIterations: kind.charter.maxIterations,
      ...(profile === null ? {} : { profile }),
      ...(effort === null ? {} : { effort }),
    });
  } catch (error) {
    const cut = budgetExhaustedAnswerOf(error);
    if (cut !== null) {
      deps.log.warn(kind.cutShort);
      return `${kind.cutShort}\n\n${cut.answer}`;
    }
    const stopped = iterationsExhaustedOf(error);
    if (stopped === null) throw error;
    const refusal = kind.outOfIterations(stopped.iterations ?? kind.charter.maxIterations);
    deps.log.warn(refusal);
    throw new Error(refusal);
  }
}

/**
 * The child's body: a `spawn_agent` input gets its answer as the call's result (`run`); an input of the fan-out (a key
 * the turn issued: `issued`, under the kind's prefix) gets its outcome, the answer or the failure, stored in the crew's
 * memory under the key its input names (child-agent.ts leaveChildOutcome), and the child always answers the kind's
 * short line: the runtime hands that line to the turn as the child's completion, so neither the answer nor a failure
 * reaches the turn twice. A slot (`slot`) takes the inputs the tool issued alone: an input that is not one, a fan-out
 * input a model wrote included (its key was never issued), is refused, so a session rule on a spawn of the child is
 * never escaped through a slot's name. The child itself (`spawn_agent`) treats every input as its own and never takes
 * a key, so a pending key copied into a spawn cannot take a slot's input. `issued` takes the key: one the crew issued
 * runs one body, a second spawn with it is refused. `live` says whether the key still is once the input ran: a fan-out
 * that settled without it (its ceiling, a cancel) retired it, and the outcome is not written. Such a body, or one whose
 * run was cancelled (`cancelled`), rejects instead of answering the short line, whatever its outcome: the runtime keeps
 * the rejection of a stopped child to itself, where a line would reach the turn, this act or the next, as a completion.
 * Whether the key was retired is what the write of the outcome found, not `live` read after it: the last outcome a
 * fan-out waits for lets it settle and retire every key, before the body that wrote it goes on; that body answers.
 */
export async function runChildBody(
  input: unknown, deps: ChildBodyDeps, slot: ChildSlotKind, run: (input: unknown) => Promise<string>,
): Promise<string> {
  if (deps.slot !== true) return await run(input);
  const parsed = parseFanOutInput(input);
  const call = parsed !== null && parsed.key.startsWith(slot.prefix) && deps.issued(parsed.key) ? parsed : null;
  if (call === null) throw new Error(slot.refusal);
  // Decided from the write itself: a fan-out that read the outcome may retire the key before this body goes on.
  let retired = false;
  const settledWithout = () => retired || deps.cancelled?.() === true;
  try {
    await leaveChildOutcome(deps.memory, call.key, undefined, () => run(call.brief), () => deps.live?.(call.key) ?? true,
      (write) => { retired = write === "retired"; });
  } catch (error) {
    // Stopped by its fan-out (its ceiling, a cancel): the rejection, which the runtime keeps to itself.
    if (settledWithout()) throw error;
    // The failure is in the crew's memory, where the wait reads it; one the memory refused, the ended row tells.
    return slot.ack;
  }
  if (settledWithout()) throw new Error(slotRetired(call.key));
  return slot.ack;
}
