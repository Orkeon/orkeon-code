// verify_claims (docs/turn.md, "The verifier", ADR 0051): the claims an answer rests on, each with the `path:line` it
// cites, checked by read-only verifiers on slots of their own, a few claims each, all at once. Pure: the slots, the
// claims read from the tool's input, their split across verifiers, the share the turn's spawns and the session's rules
// leave room for, the input one verifier is handed and the joined verdicts, one line per claim in the call's order.

import type { ChildSettled } from "../../../shared/domain/agents/instances.ts";
import { formatRule, matchesRule } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { orchestratorRoom, slotNames } from "../../../shared/domain/agents/fan-out.ts";
import { EXPLORER_ITERATION_MS, MAIN_LOOP_CONCURRENCY, TURN_ORCHESTRATORS } from "./explore-parallel.ts";
import { VERIFIER_CHARTER } from "./verifier-charter.ts";
import { reportCitations } from "./report.ts";
import { VERDICT_CONFIRMED, VERDICT_REFUTED, VERDICT_UNVERIFIABLE } from "./markers.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import { parseVerdicts, refCitation } from "./verdict.ts";
import type { Verdict } from "./verdict.ts";
import type { DecisionAnswers, DecisionQuestions } from "../../../shared/domain/decision/questions.ts";
import {
  CLAIM_WEIGHT_INSTRUCTIONS, NO_REQUEST_STATE, NO_SPAWN_LEFT, VERIFY_CLAIMS_NO_CLAIMS, claimLine, spotCheckLine, claimsBrief, verdictLine, verifyClaimBadId, verifyClaimBadRefs,
  verifyClaimBadText, verifyClaimNotAClaim, verifyClaimsDenied, verifyClaimsTooMany, verifySummary,
} from "./prompts.ts";

/** The most claims one call checks: the ones an answer rests on, not every line of every report. */
export const MAX_CLAIMS = 24;
/** The longest claim, in characters: one statement. */
export const MAX_CLAIM_CHARS = 500;
/** The most `path:line` one claim cites. */
export const MAX_CLAIM_REFS = 4;
/** The claims one verifier checks: a few reads each within its iterations. */
export const CLAIMS_PER_VERIFIER = 6;
/** The most verifiers one call runs at once, one per slot. */
export const VERIFIER_CONCURRENCY = 4;

/** The slots the verifiers of verify_claims run on (`verifier-1` …): the runtime runs the instances of one agent one at
 *  a time, so each slot is an agent of its own, built as the verifier `spawn_agent` reaches; the turn waiting on them
 *  holds its permit, as it does for the explorers (orchestratorRoom). */
export const VERIFIER_SLOTS: readonly string[] = slotNames(
  VERIFIER_CHARTER.name, orchestratorRoom(TURN_ORCHESTRATORS, MAIN_LOOP_CONCURRENCY, VERIFIER_CONCURRENCY),
);

/** The longest one verify_claims call waits: the waves its verifiers make, each at its iteration cap (one wave of 20 ×
 *  20 s, under 7 minutes). Past it the verifiers still out are stopped and their claims come back unverifiable. */
export const VERIFY_CLAIMS_CEILING_MS =
  Math.ceil(MAX_CLAIMS / CLAIMS_PER_VERIFIER / VERIFIER_CONCURRENCY) * VERIFIER_CHARTER.maxIterations * EXPLORER_ITERATION_MS;

/** The prefix of the crew-memory keys the verifiers of verify_claims leave their outcome under. */
export const VERIFY_KEY_PREFIX = "main-loop:verify";

/** One claim of a call: its id, the statement, the `path:line` it rests on. */
export interface Claim {
  id: string;
  claim: string;
  refs: string[];
}

export type ParsedClaims = { ok: true; claims: Claim[] } | { ok: false; refused: string };

/** A claim's id: a short name the verdict line starts with. */
const CLAIM_ID = /^[A-Za-z0-9][\w.-]{0,23}$/;

const oneLine = (value: string): string => value.replace(/\s+/g, " ").trim();

/** A ref as one citation: the text holds exactly one `path:line`, and nothing else once its backticks and the mount
 *  (`/workspace/`) are dropped; the ref then reads relative, as a report's citations do. */
function refOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const ref = value.replace(/`/g, "").trim();
  const cited = reportCitations(ref);
  return cited.length === 1 && (cited[0] === ref || `${WORKSPACE}/${cited[0]}` === ref) ? cited[0] : null;
}

/** The refs of one claim (a text or a list), read relative by refOf; null when one is no citation or there are none or
 *  too many. */
function refsOf(value: unknown): string[] | null {
  const list = typeof value === "string" ? [value] : value;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_CLAIM_REFS) return null;
  const refs = list.map(refOf);
  return refs.every((r) => r !== null) ? (refs as string[]) : null;
}

/** The claims of the tool's input (`{ claims: [{ id?, claim, refs }] }`), or the refusal of the call: no claim, too
 *  many, or the first that is not one (no text, one too long, an id that is not a short name or is taken, refs that
 *  are not 1 to MAX_CLAIM_REFS citations). An absent id is `c<n>`, `n` its place from one. */
export function parseClaims(input: unknown): ParsedClaims {
  const raw = input !== null && typeof input === "object" && !Array.isArray(input) ? (input as { claims?: unknown }).claims : input;
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, refused: VERIFY_CLAIMS_NO_CLAIMS };
  if (raw.length > MAX_CLAIMS) return { ok: false, refused: verifyClaimsTooMany(raw.length, MAX_CLAIMS) };
  const claims: Claim[] = [];
  const taken = new Set<string>();
  for (const [i, item] of raw.entries()) {
    const n = i + 1;
    if (item === null || typeof item !== "object" || Array.isArray(item)) return { ok: false, refused: verifyClaimNotAClaim(n) };
    const o = item as Record<string, unknown>;
    if (typeof o.claim !== "string") return { ok: false, refused: verifyClaimNotAClaim(n) };
    const claim = oneLine(o.claim);
    if (claim === "" || claim.length > MAX_CLAIM_CHARS) return { ok: false, refused: verifyClaimBadText(n, claim.length, MAX_CLAIM_CHARS) };
    const id = typeof o.id === "string" || typeof o.id === "number" ? String(o.id).trim() : o.id === undefined || o.id === null ? `c${n}` : "";
    if (!CLAIM_ID.test(id) || taken.has(id.toLowerCase())) return { ok: false, refused: verifyClaimBadId(n, id) };
    const refs = refsOf(o.refs);
    if (refs === null) return { ok: false, refused: verifyClaimBadRefs(n, MAX_CLAIM_REFS) };
    taken.add(id.toLowerCase());
    claims.push({ id, claim, refs });
  }
  return { ok: true, claims };
}

/** The claims split across verifiers in their order: as few groups as `per` claims each allows, of even sizes. */
export function splitClaims(claims: readonly Claim[], per: number): Claim[][] {
  const groups = Math.ceil(claims.length / Math.max(1, Math.floor(per)));
  const size = Math.ceil(claims.length / Math.max(1, groups));
  return Array.from({ length: groups }, (_, g) => claims.slice(g * size, (g + 1) * size)).filter((g) => g.length > 0);
}

/** What the verifier of `claims` is handed: one line per claim, its id, its statement and what it cites. */
export function claimsText(claims: readonly Claim[]): string {
  return claimsBrief(claims.map((c) => claimLine(c.id, c.claim, c.refs)));
}

/** A group of claims as planned: checked by one verifier, or refused with why. */
export interface PlannedGroup {
  claims: Claim[];
  refusal?: string;
}

/** The groups in their order: a group a deny rule on spawn_agent covers (as the spawn of the verifier with its input)
 *  is refused, taking no spawn; the others run while the `remaining` spawns of the turn last, those past them refused. */
export function planVerification(
  groups: readonly Claim[][], remaining: number, rules: readonly PermissionRule[],
): PlannedGroup[] {
  let room = Math.max(0, Math.floor(remaining));
  return groups.map((claims) => {
    const spawn = { agent: VERIFIER_CHARTER.name, input: claimsText(claims) };
    const rule = rules.find((r) => r.effect === "deny" && matchesRule(r, "spawn_agent", spawn));
    if (rule !== undefined) return { claims, refusal: verifyClaimsDenied(formatRule(rule)) };
    if (room === 0) return { claims, refusal: NO_SPAWN_LEFT };
    room -= 1;
    return { claims };
  });
}

/** The verdicts of one group: read from the verifier's reply when it gave one, else every claim unverifiable with why. */
function groupVerdicts(claims: readonly Claim[], settled: ChildSettled): Verdict[] {
  if (settled.status === "ok") return parseVerdicts(settled.reply, claims);
  const why = oneLine(settled.error);
  return claims.map((c) => ({ id: c.id, verdict: VERDICT_UNVERIFIABLE, evidence: `${settled.status}: ${why}` }));
}

/** The verdicts of every claim, in the call's order: a group's from its verifier's reply, or unverifiable with why. */
export function claimVerdicts(entries: ReadonlyArray<{ claims: Claim[]; settled: ChildSettled }>): Verdict[] {
  return entries.flatMap(({ claims, settled }) => groupVerdicts(claims, settled));
}

/** The confirmed claim the turn spot-checks first, and the `path:line` it reads (ADR 0052). */
export interface SpotCheck {
  id: string;
  ref: string;
}

/** The tool's result from the verdicts: how many claims came back each way, then the claim to spot-check first when
 *  one is named, then one verdict line per claim, in the call's order. */
export function verdictsResult(verdicts: readonly Verdict[], first?: SpotCheck): string {
  const count = (word: string) => verdicts.filter((v) => v.verdict === word).length;
  return [
    verifySummary(count(VERDICT_CONFIRMED), count(VERDICT_REFUTED), count(VERDICT_UNVERIFIABLE)),
    ...(first === undefined ? [] : [spotCheckLine(first.id, first.ref)]),
    ...verdicts.map((v) => verdictLine(v.id, v.verdict, v.evidence)),
  ].join("\n");
}

/** The tool's result: how many claims came back each way, then one verdict line per claim, in the call's order. */
export function joinVerdicts(entries: ReadonlyArray<{ claims: Claim[]; settled: ChildSettled }>): string {
  return verdictsResult(claimVerdicts(entries));
}

/** The claims the verdicts confirm, in the call's order. */
export function confirmedClaims(claims: readonly Claim[], verdicts: readonly Verdict[]): Claim[] {
  const confirmed = new Set(verdicts.filter((v) => v.verdict === VERDICT_CONFIRMED).map((v) => v.id));
  return claims.filter((c) => confirmed.has(c.id));
}

/** The request as the decision model reads it. */
export const WEIGHT_REQUEST_CHARS = 2_000;
/** The name of the question that weighs the confirmed claims. */
export const WEIGHT_QUESTION = "carries";

/** What the decision model reads to weigh the confirmed claims: the turn's request, or a line that stands for it. */
export function weightState(request: string): string {
  const text = request.trim();
  return text === "" ? NO_REQUEST_STATE : text.slice(0, WEIGHT_REQUEST_CHARS);
}

/** One choice among the confirmed claims, each by its id. */
export function weightQuestion(claims: readonly Claim[]): DecisionQuestions {
  const criteria: Record<string, string> = {};
  for (const c of claims) criteria[c.id] = c.claim;
  return { [WEIGHT_QUESTION]: { type: "choice", criteria, instructions: CLAIM_WEIGHT_INSTRUCTIONS } };
}

/** The claim the model chose and the line to read: the first `path:line` of its verdict in a file of its refs, else
 *  its first ref; none
 *  when the model did not answer or chose no confirmed claim. */
export function spotCheckOf(answers: DecisionAnswers | null, confirmed: readonly Claim[], verdicts: readonly Verdict[]): SpotCheck | undefined {
  const answer = answers?.[WEIGHT_QUESTION];
  if (answer?.type !== "choice") return undefined;
  const claim = confirmed.find((c) => c.id === answer.choice);
  if (claim === undefined) return undefined;
  const evidence = verdicts.find((v) => v.id === claim.id)?.evidence ?? "";
  return { id: claim.id, ref: refCitation(evidence, claim.refs) ?? claim.refs[0] };
}
