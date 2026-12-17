// What the crews of a batch's chain answer, read by what chains them: the command's `completed`, and the batch agent of
// a parallel wave. dev-implement and dev-batches answer JSON, `{ lines, next?, hash? }`: the lines are printed, the rest
// is read as data. dev-verify answers the text /dev-batches --audit prints: run in the same process its verdict comes
// typed beside that text (BatchAudit), but back from the crew the text alone crosses, so its two lines are read by the
// patterns of markers.ts their writer shares. Pure.
import { isCommitHash } from "../git/close.ts";
import { VALID_LINE, WRITTEN_LINE } from "./markers.ts";

export interface ChainAnswer {
  lines: string[];
  /** The crew the answer names to run next, its input as it wrote it. */
  next?: { crew?: unknown; input?: Record<string, unknown> };
  /** The commit a batch's close made. */
  hash?: string;
}

/** The JSON answer of a crew of the chain; null for any other text (an audit's). */
export function parseChainAnswer(payload: string): ChainAnswer | null {
  let value: { lines?: unknown; next?: ChainAnswer["next"]; hash?: unknown } | null;
  try {
    value = JSON.parse(payload);
  } catch {
    return null;
  }
  if (value === null || typeof value !== "object" || !Array.isArray(value.lines)) return null;
  return {
    lines: value.lines.map(String),
    ...(value.next ? { next: value.next } : {}),
    ...(isCommitHash(value.hash) ? { hash: value.hash } : {}),
  };
}

/** The input of the audit dev-implement's answer names, its steps green; null when it names none. */
export function auditNamedBy(answer: ChainAnswer): Record<string, unknown> | null {
  return answer.next?.crew === "dev-verify" ? answer.next.input ?? null : null;
}

/** An audit of a batch: the text printed, and the verdict it wrote. */
export interface BatchAudit {
  text: string;
  /** Absent when no audit finished: a refused input, a red gate, a spent budget, a file that could not be written. */
  verdict?: "VALID" | "GAPS";
  /** On GAPS, the finding the correction starts from. */
  finding?: string;
}

/** The batch an audit's text says VALID and the plan beside its verdict file; null when it says no such thing. The
 *  VALID line is the audit's own: at the start of a line, after the verdict file's, for that file's batch; a gap that
 *  quotes it from model text closes nothing. */
export function validAuditOf(text: string): { batch: string; plan: string } | null {
  const written = WRITTEN_LINE.exec(text);
  if (written === null) return null;
  const batch = VALID_LINE.exec(text.slice(written.index + written[0].length))?.[1];
  return batch === undefined || batch !== written[3] ? null : { batch, plan: `${written[1]}/${written[2]}-PLAN.md` };
}
