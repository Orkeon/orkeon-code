// The inputs of verify_claims and what becomes of them (docs/turn.md, "The verifier"): the claims read or refused,
// their split across verifiers, the plan under the session's rules and the turn's spawns, and the joined verdicts.
import type { Claim } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import { MAX_CLAIMS, MAX_CLAIM_CHARS, MAX_CLAIM_REFS } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";
import type { Verdict } from "../../../../src/crews/main-loop/domain/verdict.ts";
import type { DecisionAnswers } from "../../../../src/shared/domain/decision/questions.ts";
import {
  VERIFY_CLAIMS_NO_CLAIMS, verifyClaimBadId, verifyClaimBadRefs, verifyClaimBadText, verifyClaimNotAClaim, verifyClaimsTooMany,
} from "../../../../src/crews/main-loop/domain/prompts.ts";

/** A claim of the call, `n` its number: `c<n>`, citing `src/<n>.ts:<n>`. */
export const claim = (n: number): Claim => ({ id: `c${n}`, claim: `claim ${n}`, refs: [`src/${n}.ts:${n}`] });

/** `count` claims, c1 to c<count>. */
export const claims = (count: number): Claim[] => Array.from({ length: count }, (_, i) => claim(i + 1));

export interface ReadCase {
  name: string;
  input: unknown;
  claims: readonly Claim[];
}

export const READ_CASES: readonly ReadCase[] = [
  {
    name: "reads a claim with its id, its text on one line and its refs, backticks dropped",
    input: { claims: [{ id: "gate", claim: "the gate\n refuses a deny", refs: ["`src/gate.ts:12`", "src/gate.ts:40-52"] }] },
    claims: [{ id: "gate", claim: "the gate refuses a deny", refs: ["src/gate.ts:12", "src/gate.ts:40-52"] }],
  },
  {
    name: "names a claim with no id after its place",
    input: { claims: [{ claim: "a", refs: ["src/a.ts:1"] }, { claim: "b", refs: "src/b.ts:2" }] },
    claims: [{ id: "c1", claim: "a", refs: ["src/a.ts:1"] }, { id: "c2", claim: "b", refs: ["src/b.ts:2"] }],
  },
  {
    name: "reads a numeric id as its text",
    input: { claims: [{ id: 7, claim: "a", refs: ["src/a.ts#L3"] }] },
    claims: [{ id: "7", claim: "a", refs: ["src/a.ts#L3"] }],
  },
  {
    name: "reads a bare list of claims",
    input: [{ claim: "a", refs: ["Makefile:3"] }],
    claims: [{ id: "c1", claim: "a", refs: ["Makefile:3"] }],
  },
  {
    name: "reads a ref under the mount relative to it",
    input: { claims: [{ claim: "a", refs: ["/workspace/src/a.ts:40", "`/workspace/src/b.ts#L2`"] }] },
    claims: [{ id: "c1", claim: "a", refs: ["src/a.ts:40", "src/b.ts#L2"] }],
  },
];

export interface RefusedCase {
  name: string;
  input: unknown;
  refused: string;
}

const ref = ["src/a.ts:1"];

export const REFUSED_CASES: readonly RefusedCase[] = [
  { name: "refuses a call with no claim", input: { claims: [] }, refused: VERIFY_CLAIMS_NO_CLAIMS },
  { name: "refuses a call whose claims are not a list", input: { claims: "a" }, refused: VERIFY_CLAIMS_NO_CLAIMS },
  {
    name: "refuses a call over the claims one call checks",
    input: { claims: Array.from({ length: MAX_CLAIMS + 1 }, () => ({ claim: "a", refs: ref })) },
    refused: verifyClaimsTooMany(MAX_CLAIMS + 1, MAX_CLAIMS),
  },
  { name: "refuses a claim that is a text", input: { claims: ["a"] }, refused: verifyClaimNotAClaim(1) },
  { name: "refuses a claim with no claim text", input: { claims: [{ refs: ref }] }, refused: verifyClaimNotAClaim(1) },
  { name: "refuses an empty claim", input: { claims: [{ claim: "  ", refs: ref }] }, refused: verifyClaimBadText(1, 0, MAX_CLAIM_CHARS) },
  {
    name: "refuses a claim over its length",
    input: { claims: [{ claim: "x".repeat(MAX_CLAIM_CHARS + 1), refs: ref }] },
    refused: verifyClaimBadText(1, MAX_CLAIM_CHARS + 1, MAX_CLAIM_CHARS),
  },
  { name: "refuses an id that is no short name", input: { claims: [{ id: "a b", claim: "a", refs: ref }] }, refused: verifyClaimBadId(1, "a b") },
  {
    name: "refuses an id another claim of the call holds, whatever its case",
    input: { claims: [{ id: "A", claim: "a", refs: ref }, { id: "a", claim: "b", refs: ref }] },
    refused: verifyClaimBadId(2, "a"),
  },
  { name: "refuses a claim with no refs", input: { claims: [{ claim: "a" }] }, refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS) },
  { name: "refuses a claim with an empty list of refs", input: { claims: [{ claim: "a", refs: [] }] }, refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS) },
  { name: "refuses a ref that is no path:line", input: { claims: [{ claim: "a", refs: ["src/a.ts"] }] }, refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS) },
  {
    name: "refuses a ref that holds more than its citation",
    input: { claims: [{ claim: "a", refs: ["see src/a.ts:1"] }] },
    refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS),
  },
  {
    name: "refuses an absolute ref outside the mount",
    input: { claims: [{ claim: "a", refs: ["/etc/a.conf:3"] }] },
    refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS),
  },
  { name: "refuses a URL as a ref", input: { claims: [{ claim: "a", refs: ["https://example.com:443"] }] }, refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS) },
  {
    name: "refuses a claim over the refs one claim cites",
    input: { claims: [{ claim: "a", refs: Array.from({ length: MAX_CLAIM_REFS + 1 }, (_, i) => `src/a.ts:${i + 1}`) }] },
    refused: verifyClaimBadRefs(1, MAX_CLAIM_REFS),
  },
];

export interface SplitCase {
  name: string;
  count: number;
  sizes: readonly number[];
}

export const SPLIT_CASES: readonly SplitCase[] = [
  { name: "keeps a few claims to one verifier", count: 4, sizes: [4] },
  { name: "keeps as many claims as one verifier checks to one", count: 6, sizes: [6] },
  { name: "splits one claim past them into two groups of even sizes", count: 7, sizes: [4, 3] },
  { name: "splits the most claims of a call across four verifiers", count: 24, sizes: [6, 6, 6, 6] },
];

/** A deny rule on the spawn of the verifier whose input names claim 2. */
export const DENY_CLAIM_2: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "input", pattern: "*claim 2*" };

/** What the verifier of claims 1 and 2 is handed. */
export const CLAIMS_TEXT = "c1: claim 1 [cites src/1.ts:1]\nc2: claim 2 [cites src/2.ts:2]";

/** The verdicts on claims 1 to 3: c1 and c3 confirmed (c3 on a line of its own), c2 refuted. */
export const MIXED_VERDICTS: Verdict[] = [
  { id: "c1", verdict: "confirmed", evidence: "src/1.ts:1 holds" },
  { id: "c2", verdict: "refuted", evidence: "src/2.ts:2 says no" },
  { id: "c3", verdict: "confirmed", evidence: "src/3.ts:30 holds" },
];

/** The result of those verdicts with c3 named first. */
export const RANKED_RESULT = [
  "Verdicts: 2 confirmed, 1 refuted, 0 unverifiable",
  "Read first yourself: c3 at `src/3.ts:30`, the confirmed claim the answer rests on most",
  "c1 confirmed — src/1.ts:1 holds",
  "c2 refuted — src/2.ts:2 says no",
  "c3 confirmed — src/3.ts:30 holds",
].join("\n");

const chose = (choice: string): DecisionAnswers => ({ carries: { type: "choice", choice, confidence: 0.7, probabilities: { [choice]: 0.7 } } });

/** What the decision model answers about the confirmed claims c1 and c3, and the spot-check read from it. */
export const SPOT_CHECK_CASES: readonly { readonly name: string; readonly answers: DecisionAnswers | null; readonly verdicts: Verdict[]; readonly spot: { id: string; ref: string } | undefined }[] = [
  { name: "names the chosen claim at the first line its verdict cites", answers: chose("c3"), verdicts: MIXED_VERDICTS, spot: { id: "c3", ref: "src/3.ts:30" } },
  {
    name: "names the chosen claim at its first ref when its verdict cites no line",
    answers: chose("c1"), verdicts: [{ id: "c1", verdict: "confirmed", evidence: "holds" }, MIXED_VERDICTS[2]], spot: { id: "c1", ref: "src/1.ts:1" },
  },
  {
    name: "names the first line its verdict cites in a file of its refs, past a line of another file",
    answers: chose("c3"),
    verdicts: [MIXED_VERDICTS[0], { id: "c3", verdict: "confirmed", evidence: "src/other.ts:5 calls src/3.ts:31" }],
    spot: { id: "c3", ref: "src/3.ts:31" },
  },
  { name: "names none when the model chose no confirmed claim", answers: chose("c2"), verdicts: MIXED_VERDICTS, spot: undefined },
  { name: "names none when the model did not answer", answers: null, verdicts: MIXED_VERDICTS, spot: undefined },
];
