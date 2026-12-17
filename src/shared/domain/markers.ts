// The markers of shared/domain: the values a writer and a reader share (ADR 0026).

// ── Compaction ──────────────────────────────────────────────────────────

/** The markers the summary is written between; the host keeps only what they enclose. */
export const SUMMARY_OPEN = "<summary>";
export const SUMMARY_CLOSE = "</summary>";

/** Content marker of the compaction boundary — survives stores that round-trip
 *  only role/content, so detection never depends on `subtype`. The model never
 *  reads it: the history block leaves boundaries out. */
export const COMPACT_BOUNDARY_MARKER = "[compact-boundary]";

/** The first line of the summary message: what it is, so its "still to do" part
 *  does not read as a fresh request. */
export const COMPACTED_HEADER = "[compacted] Summary of the earlier turns, written when they were compacted: a record of the work, not a new request.";

/** The label of the summary's first part, which says what the user asked for: the title of a saved session whose first
 *  request was compacted is read behind it. */
export const SUMMARY_REQUEST_LABEL = "The request:";

// ── Marked messages ─────────────────────────────────────────────────────

/** The marker of the stored message holding a turn's context lines; the header names it as material. */
export const TURN_CONTEXT_MARKER = "[turn-context]";

/** The first and last lines' starts of the envelope the runtime wraps a tool's result in before a callback sees it
 *  (Orkeon's ToolResultSanitizer under its default policy): the trace reads what lies between. */
export const RESULT_ENVELOPE_OPEN = "--- BEGIN Tool Result: ";
export const RESULT_ENVELOPE_CLOSE = "--- END Tool Result: ";

/** The marker of a turn's tool trace; the header names it as material. */
export const TOOL_TRACE_MARKER = "[tools]";

/** The reason a compaction is skipped when the buffer holds too little to summarise. */
export const BUFFER_TOO_SMALL = "buffer too small";

/** The line that closes the output of the session start script. */
export const SESSION_START_END_MARKER = "\n[End of session start script]";

// ── Requests the program writes ─────────────────────────────────────────

/** How each request the program sends as the user's opens: the session stores it as a user message, and these tell it
 *  from one the person typed. The launchers read the same openings (orkeon-code, orkeon-code.ps1). */
export const PLAN_REQUEST_OPENING = "The user approved the plan of your last answer.";
export const SUMMARY_REQUEST_OPENING = "Summarise this session for the user from the conversation so far";
export const VERIFY_REQUEST_OPENING = "Check that the project works by running it: follow ";
