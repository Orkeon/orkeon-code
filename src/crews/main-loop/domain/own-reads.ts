// The reads the turn makes itself, and when it is reminded to brief the rest and to send its independent reads
// together (docs/turn.md, "Searching the code"). A live trial showed a turn reading thirty files one call at a time
// while the header told it to brief past a handful: the reminder reaches the model in the result it reads, where the
// header's rule did not. Pure.

import { READ_TOOLS } from "../../../shared/domain/agent-policy/permission.ts";

/** The turn's own reads in one act after which it is reminded, once. */
export const OWN_READS_BEFORE_BRIEF = 8;

/** Whether a call of the turn counts as one of its own reads: a read tool, never a spawn nor a fan-out. */
export function isOwnRead(tool: string): boolean {
  return READ_TOOLS.includes(tool.trim().toLowerCase());
}

/** Whether the read that brought the act's count to `reads` is the one the reminder rides on. */
export function remindsAt(reads: number): boolean {
  return reads === OWN_READS_BEFORE_BRIEF;
}
