// The deps verifyClaims runs over: a FakeChildRuntime whose verifiers confirm every claim they were handed at the
// first pause, the spawns the turn already started as rows of that runtime, and the session's rules.
import type { VerifyClaimsDeps } from "../../../../src/crews/main-loop/application/verify-claims.ts";
import { parseFanOutInput } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";
import { FakeChildRuntime } from "../../../support/doubles/fake-child-runtime.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { FakeConfigStore } from "../../../support/doubles/fake-config-store.ts";
import { FakeDecisionModel } from "../../../support/doubles/fake-decision-model.ts";
import type { FanOutJudge } from "../../../../src/crews/main-loop/application/fan-out-judge.ts";

/** The deps, the turn having started `spent` spawns before the call; each verifier confirms each claim of its input
 *  (`<id>: …`) on the line it cites, after the first pause. */
export function verifySetup(spent: number, rules: PermissionRule[] = []) {
  const runtime = new FakeChildRuntime();
  for (let n = 1; n <= spent; n++) runtime.rows.push({ id: `a${n}`, agent: "01JAGENTID8", state: "completed" });
  runtime.script = (n, rt) => {
    if (n !== 1) return;
    for (const child of rt.spawned) {
      const call = parseFanOutInput(child.input);
      if (call === null) continue;
      const reply = call.brief.split("\n").map((line) => {
        const [id] = line.split(":");
        return `${id} confirmed — ${/\[cites ([^,\]]+)/.exec(line)?.[1] ?? ""} holds`;
      }).join("\n");
      rt.memory.set(call.key, { ok: true, reply });
      const row = rt.rows.find((r) => r.id === child.id);
      if (row !== undefined) row.state = "completed";
    }
  };
  const deps: VerifyClaimsDeps = { runtime, clock: runtime.clock, log: new FakeLogger(), rules, baseline: 0 };
  return { runtime, deps };
}

/** `count` claims, c1 to c<count>, claim n citing `src/<n>.ts:<n>`. */
export const claimsInput = (count: number) => ({
  claims: Array.from({ length: count }, (_, i) => ({ claim: `claim ${i + 1}`, refs: [`src/${i + 1}.ts:${i + 1}`] })),
});

/** The verdicts on seven claims, all confirmed by the verifiers of the two groups. */
export const SEVEN_CONFIRMED = [
  "Verdicts: 7 confirmed, 0 refuted, 0 unverifiable",
  ...Array.from({ length: 7 }, (_, i) => `c${i + 1} confirmed — src/${i + 1}.ts:${i + 1} holds`),
].join("\n");

/** A deny rule on every spawn of the verifier. */
export const DENY_VERIFIER: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "verifier" };

/** The judging with verify.rank on and a decision model that chooses `choice` among the confirmed claims. */
export function rankingJudge(choice: string): FanOutJudge {
  const config = new FakeConfigStore();
  config.values = { "verify.rank": "on" };
  const decision = new FakeDecisionModel();
  decision.answers = { carries: { type: "choice", choice, confidence: 0.8, probabilities: { [choice]: 0.8 } } };
  return { config, decision, request: "where is the gate?" };
}

/** The verdicts on two claims, c2 named first as the one to read. */
export const TWO_RANKED = [
  "Verdicts: 2 confirmed, 0 refuted, 0 unverifiable",
  "Read first yourself: c2 at `src/2.ts:2`, the confirmed claim the answer rests on most",
  "c1 confirmed — src/1.ts:1 holds",
  "c2 confirmed — src/2.ts:2 holds",
].join("\n");
