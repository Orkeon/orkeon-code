// The verifier's one act on the claims it is handed (docs/turn.md, "The verifier", ADR 0051), and its body on a slot of
// verify_claims (child-act.ts): the claims are the user message. By `spawn_agent` the answer is the call's result; by
// verify_claims it is stored for the tool, which reads the verdicts out of it (verdict.ts).

import { VERIFY_KEY_PREFIX } from "../domain/verify-claims.ts";
import { VERIFIER_CHARTER } from "../domain/verifier-charter.ts";
import { VERIFY_CLAIMS_ACK } from "../domain/prompts.ts";
import { VERIFIER_SYSTEM } from "./prompts.ts";
import { runChildAct, runChildBody } from "./child-act.ts";
import type { ChildActDeps, ChildActKind, ChildBodyDeps } from "./child-act.ts";
import {
  VERIFIER_CUT_SHORT, VERIFIER_NO_CLAIMS, VERIFIER_SLOT_REFUSAL, verifierInputTooLong, verifierOutOfIterations, verifierRunning,
} from "./messages.ts";

/** What the verifier's act runs over: the explorer's ports (its model, its log, its route). */
export type VerifierDeps = ChildActDeps;

const VERIFIER_KIND: ChildActKind = {
  charter: VERIFIER_CHARTER, system: VERIFIER_SYSTEM, empty: VERIFIER_NO_CLAIMS, tooLong: verifierInputTooLong,
  running: verifierRunning, cutShort: VERIFIER_CUT_SHORT, outOfIterations: verifierOutOfIterations,
};

/** The verifier's verdicts on `input`, the claims; throws on an empty input, one over MAX_BRIEF_CHARS, or an act that
 *  used its iterations without an answer. */
export async function runVerifier(input: unknown, deps: VerifierDeps): Promise<string> {
  return await runChildAct(input, deps, VERIFIER_KIND);
}

/** The verifier's body, as the explorer's (child-act.ts runChildBody): the claims of verify_claims under
 *  VERIFY_KEY_PREFIX leave their outcome in the crew's memory and answer VERIFY_CLAIMS_ACK; a `spawn_agent` input gets
 *  its verdicts. */
export async function runVerifierChild(input: unknown, deps: ChildBodyDeps): Promise<string> {
  return await runChildBody(input, deps, {
    prefix: VERIFY_KEY_PREFIX, refusal: VERIFIER_SLOT_REFUSAL, ack: VERIFY_CLAIMS_ACK,
  }, (claims) => runVerifier(claims, deps));
}
