// verify_claims (docs/turn.md, "The verifier", ADR 0051): the claims an answer rests on, checked by read-only
// verifiers before the turn answers, so the turn does not read the cited lines again itself. The claims are read and
// split, a few per verifier; a group a session deny rule on spawn_agent covers is refused, as that spawn of the
// verifier would be; the groups the turn's spawns leave room for run as background children of the crew, one per slot
// of the verifier at once (child-agent.ts runChildFanOut, as explore_parallel's explorers do), the rest come back
// unverifiable; and the verdicts come back one line per claim, in the call's order. The spawns are the turn's: those
// it already started, explorers included, are counted first (treeSpawnsLeft). With `verify.rank` on, the confirmed
// claim the answer rests on most is named under the summary, as the one the turn reads itself (fan-out-judge.ts).

import { VERIFIER_CHARTER } from "../domain/verifier-charter.ts";
import {
  CLAIMS_PER_VERIFIER, VERIFIER_SLOTS, VERIFY_CLAIMS_CEILING_MS, VERIFY_KEY_PREFIX, claimVerdicts, claimsText, parseClaims,
  planVerification, splitClaims, verdictsResult,
} from "../domain/verify-claims.ts";
import { settlePlanned, turnSpawnsLeft } from "./explore-parallel.ts";
import type { ExploreParallelDeps, ExploreParallelResult } from "./explore-parallel.ts";
import { spotCheck } from "./fan-out-judge.ts";

/** What verify_claims runs over: the same as explore_parallel, bound by the turn for its run. */
export type VerifyClaimsDeps = ExploreParallelDeps;

/** The verdicts on the claims `input` names, or the refusal of a call whose claims cannot be read. */
export async function verifyClaims(input: unknown, deps: VerifyClaimsDeps): Promise<ExploreParallelResult> {
  const parsed = parseClaims(input);
  // The operator sees why a call started no verifier; the model reads it in the result.
  if (!parsed.ok) { deps.log.warn(parsed.refused); return parsed; }
  const plan = planVerification(splitClaims(parsed.claims, CLAIMS_PER_VERIFIER), turnSpawnsLeft(deps), deps.rules);
  const settled = await settlePlanned(deps, plan, {
    agent: VERIFIER_CHARTER.name, prefix: VERIFY_KEY_PREFIX, inputOf: (p) => claimsText(p.claims),
    ceilingMs: VERIFY_CLAIMS_CEILING_MS, slots: VERIFIER_SLOTS,
  });
  const verdicts = claimVerdicts(plan.map((p, i) => ({ claims: p.claims, settled: settled[i] })));
  return { ok: true, report: verdictsResult(verdicts, await spotCheck(parsed.claims, verdicts, deps.judge, deps.log, deps.cancelled)) };
}
