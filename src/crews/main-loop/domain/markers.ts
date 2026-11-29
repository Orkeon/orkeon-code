// The markers of the main loop's domain: the values a writer and a reader share (ADR 0026).

// ── The explorer's report ───────────────────────────────────────────────

/** The citation shape the explorer's prompt asks every finding to carry. */
export const CITATION_FORM = "path:line";

/** An example of the citation, as the prompt shows it; the parser reads it as one. */
export const CITATION_EXAMPLE = "src/app.ts:42";

/** A citation in a report: a path (a dot or a slash in it), a colon, a line, a range of lines allowed. */
export const CITATION_PATTERN = /[\w@~+-]*(?:[./][\w@~+-]+)+:\d+(?:-\d+)?/g;
