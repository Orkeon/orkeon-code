// The messages the harness stores in the session with a marker opening them: a turn's context lines, the summary of
// compacted turns, a turn's tool trace. They are material, never a request the user typed, even one that opens with
// a bracket ("[bug] why does it fail?"). The program also sends requests of its own as the user's (an approved plan to
// carry out, /summary, /verify): a turn answers them, and the person did not type them either.
import {
  COMPACTED_HEADER, PLAN_REQUEST_OPENING, SUMMARY_REQUEST_OPENING, TOOL_TRACE_MARKER, TURN_CONTEXT_MARKER, VERIFY_REQUEST_OPENING,
} from "./markers.ts";
import type { SessionMsg } from "./types.ts";

/** The marker that opens the summary of compacted turns. */
export const COMPACTED_MARKER = COMPACTED_HEADER.slice(0, COMPACTED_HEADER.indexOf("]") + 1);

const MARKERS: readonly string[] = [TURN_CONTEXT_MARKER, COMPACTED_MARKER, TOOL_TRACE_MARKER];

/** Whether a stored message opens with one of the harness's markers. */
export function isMarkedMessage(content: string): boolean {
  return MARKERS.some((m) => content.startsWith(m));
}

const PROGRAM_REQUESTS: readonly string[] = [PLAN_REQUEST_OPENING, SUMMARY_REQUEST_OPENING, VERIFY_REQUEST_OPENING];

/** Whether the program wrote `content` in the user's place: a marked message, or a request it sends itself. */
function isProgramRequest(content: string): boolean {
  return isMarkedMessage(content) || PROGRAM_REQUESTS.some((opening) => content.startsWith(opening));
}

/** Whether the person typed `message`: a user message the program did not write, with something in it. */
export function isTypedRequest(message: SessionMsg): boolean {
  return message.role === "user" && !isProgramRequest(message.content) && message.content.trim().length > 0;
}

/** How many messages at the end of `messages` are the request still waiting for its answer: the last one when it is a
 *  request (a user message no marker opens, one the program sends included), with the [turn-context] stored just before
 *  it; none when the buffer ends on an answer or on a message of the harness. The first message, the head of the buffer,
 *  is never counted. */
export function pendingRequestLength(messages: readonly SessionMsg[]): number {
  const last = messages.length - 1;
  if (last < 1 || !isRequest(messages[last])) return 0;
  const before = messages[last - 1];
  return last >= 2 && before.role === "user" && String(before.content).startsWith(TURN_CONTEXT_MARKER) ? 2 : 1;
}

function isRequest(message: SessionMsg): boolean {
  return message.role === "user" && !isMarkedMessage(String(message.content));
}
