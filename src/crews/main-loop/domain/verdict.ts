// The verifier's reply read as verdicts (docs/turn.md, "The verifier"): one line per claim, `<id> confirmed|refuted|
// unverifiable — <path:line> <evidence>`. Pure and tolerant, as a model writes: a list marker, bold or backticks around
// the id or the verdict, a colon or a dash for the separator, any case. A line for an id the verifier was not handed is
// dropped; a claim with no line, or a confirmation that cites no `path:line` it saw, comes back unverifiable. The first
// line of an id wins.

import { VERDICTS, VERDICT_CONFIRMED, VERDICT_UNVERIFIABLE } from "./markers.ts";
import type { VerdictWord } from "./markers.ts";
import { isUnsourced } from "./report.ts";
import { VERDICT_MISSING, confirmedUncited } from "./prompts.ts";

/** One claim's verdict and the evidence the verifier gave for it. */
export interface Verdict {
  id: string;
  verdict: VerdictWord;
  evidence: string;
}

/** A verdict line once its list marker is dropped: the id, the verdict word, then the evidence after a separator. */
const VERDICT_LINE = new RegExp(
  "^[`*_]*([\\w.-]+?)[`*_]*\\s*[:—–-]?\\s*[`*_]*(" + VERDICTS.join("|") + ")[`*_]*(?:\\s*[:—–-]+\\s*|\\s+|$)(.*)$", "i",
);

/** A list marker or a quote at the start of a line: `- `, `* `, `1. `, `2) `, `> `. */
const LIST_MARKER = /^\s*(?:[-*•>]+|\d+[.)])?\s*/;

/** The verdict a line gives, or null for a line that is none. */
function verdictOf(line: string): Verdict | null {
  const m = VERDICT_LINE.exec(line.replace(LIST_MARKER, "").trim());
  if (m === null) return null;
  return { id: m[1], verdict: m[2].toLowerCase() as VerdictWord, evidence: m[3].trim() };
}

/** The verdicts of `reply` for the claims `ids`, in their order: one each, read as the header says. */
export function parseVerdicts(reply: string, ids: readonly string[]): Verdict[] {
  const found = new Map<string, Verdict>();
  for (const line of reply.split(/\r?\n/)) {
    const v = verdictOf(line);
    if (v === null) continue;
    const id = ids.find((known) => known.toLowerCase() === v.id.toLowerCase());
    if (id !== undefined && !found.has(id)) found.set(id, { ...v, id });
  }
  return ids.map((id) => {
    const v = found.get(id);
    if (v === undefined) return { id, verdict: VERDICT_UNVERIFIABLE, evidence: VERDICT_MISSING };
    if (v.verdict === VERDICT_CONFIRMED && isUnsourced(v.evidence)) {
      return { id, verdict: VERDICT_UNVERIFIABLE, evidence: confirmedUncited(v.evidence) };
    }
    return v;
  });
}
