// The verifier's reply read as verdicts (docs/turn.md, "The verifier"): one line per claim, `<id> confirmed|refuted|
// unverifiable — <path:line> <evidence>`. Pure and tolerant, as a model writes: a list marker, bold, backticks or
// brackets around the id or the verdict, a colon, a dash, a full stop or a comma for the separator, a markdown table
// row, any case. A line for an id the verifier was not handed is dropped; a claim with no line, a confirmation that
// cites no `path:line` it saw, or none in a file of the claim's refs, comes back unverifiable. The first line of an id
// wins.

import { CITATION_PATTERN, VERDICTS, VERDICT_CONFIRMED, VERDICT_SEPARATOR, VERDICT_UNVERIFIABLE } from "./markers.ts";
import type { VerdictWord } from "./markers.ts";
import { isUnsourced } from "./report.ts";
import { VERDICT_MISSING, confirmedOffRefs, confirmedUncited } from "./prompts.ts";

/** One claim's verdict and the evidence the verifier gave for it. */
export interface Verdict {
  id: string;
  verdict: VerdictWord;
  evidence: string;
}

/** What parseVerdicts needs of a claim: its id, and the `path:line` it cites. */
export interface VerdictClaim {
  id: string;
  refs: readonly string[];
}

/** Marks a model wraps a word in: bold, italics, backticks, brackets. */
const WRAP = "[`*_()\\[\\]]*";

/** A verdict line once its list marker is dropped: the id, the verdict word, then the evidence after a separator. */
const VERDICT_LINE = new RegExp(
  "^" + WRAP + "([\\w.-]+?)" + WRAP + "\\s*[:—–.,-]?\\s*" + WRAP + "(" + VERDICTS.join("|") + ")" + WRAP +
    "(?:\\s*[:—–.,;-]+\\s*|\\s+|$)(.*)$",
  "i",
);

/** A list marker or a quote at the start of a line: `- `, `* `, `1. `, `2) `, `> `. */
const LIST_MARKER = /^\s*(?:[-*•>]+|\d+[.)])?\s*/;

/** A markdown table row as a verdict line: its id cell, its verdict cell, then the other cells as the evidence. */
function tableRow(line: string): string {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|")) return line;
  const cells = trimmed.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  if (cells.length < 2) return line;
  const rest = cells.slice(2).filter((c) => c !== "").join(" ");
  return `${cells[0]} ${cells[1]}${rest === "" ? "" : ` ${VERDICT_SEPARATOR} ${rest}`}`;
}

/** The verdict a line gives, or null for a line that is none. */
function verdictOf(line: string): Verdict | null {
  const m = VERDICT_LINE.exec(tableRow(line).replace(LIST_MARKER, "").trim());
  if (m === null) return null;
  return { id: m[1], verdict: m[2].toLowerCase() as VerdictWord, evidence: m[3].trim() };
}

/** The paths `text` cites. */
function citedPaths(text: string): string[] {
  const pattern = new RegExp(CITATION_PATTERN.source, "g");
  const found: string[] = [];
  for (let m = pattern.exec(text); m !== null; m = pattern.exec(text)) found.push(m[2]);
  return found;
}

/** A cited path in one spelling: any leading `./` left out. A path of CITATION_PATTERN never holds a backslash, nor
 *  the mount's prefix (the pattern reads `/workspace/src/a.ts:40` as `src/a.ts`), so there is nothing else to fold. */
function normalisedPath(path: string): string {
  let p = path;
  while (p.startsWith("./")) p = p.slice(2);
  return p;
}

/** Two paths name the same file: equal once normalised. A path that only ends like the other names another file
 *  (`a.ts` and `lib/a.ts`, `src/x.ts` and `tests/src/x.ts`): the comparison stays strict because the verifier's charter
 *  (VERIFIER_SYSTEM, application/prompts.ts) asks for each path relative to /workspace, the spelling the turn's claims
 *  cite, so a claim on a bare `a.ts` (the file at the mount's root) is confirmed on `a.ts:<line>`. */
function samePath(a: string, b: string): boolean {
  return normalisedPath(a) === normalisedPath(b);
}

/** Whether `evidence` cites a line of one of the files `refs` cite. */
function citesARef(evidence: string, refs: readonly string[]): boolean {
  const own = refs.flatMap(citedPaths);
  return citedPaths(evidence).some((path) => own.some((ref) => samePath(path, ref)));
}

/** The first `path:line` of `evidence` in a file one of `refs` cites, as citesARef reads it; none when it cites none. */
export function refCitation(evidence: string, refs: readonly string[]): string | undefined {
  const own = refs.flatMap(citedPaths);
  const pattern = new RegExp(CITATION_PATTERN.source, "g");
  for (let m = pattern.exec(evidence); m !== null; m = pattern.exec(evidence)) {
    if (own.some((ref) => samePath(m[2], ref))) return `${m[2]}${m[3]}`;
  }
  return undefined;
}

/** The verdicts of `reply` for `claims`, in their order: one each, read as the header says. */
export function parseVerdicts(reply: string, claims: readonly VerdictClaim[]): Verdict[] {
  const found = new Map<string, Verdict>();
  for (const line of reply.split(/\r?\n/)) {
    const v = verdictOf(line);
    if (v === null) continue;
    const claim = claims.find((known) => known.id.toLowerCase() === v.id.toLowerCase());
    if (claim !== undefined && !found.has(claim.id)) found.set(claim.id, { ...v, id: claim.id });
  }
  return claims.map(({ id, refs }) => {
    const v = found.get(id);
    if (v === undefined) return { id, verdict: VERDICT_UNVERIFIABLE, evidence: VERDICT_MISSING };
    if (v.verdict !== VERDICT_CONFIRMED) return v;
    if (isUnsourced(v.evidence)) return { id, verdict: VERDICT_UNVERIFIABLE, evidence: confirmedUncited(v.evidence) };
    if (!citesARef(v.evidence, refs)) return { id, verdict: VERDICT_UNVERIFIABLE, evidence: confirmedOffRefs(v.evidence) };
    return v;
  });
}
