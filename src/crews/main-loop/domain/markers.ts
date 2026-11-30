// The markers of the main loop's domain: the values a writer and a reader share (ADR 0026).

import { WORKSPACE } from "../../../shared/domain/vfs.ts";

// ── The explorer's report ───────────────────────────────────────────────

/** The citation shape the explorer's prompt asks every finding to carry. */
export const CITATION_FORM = "path:line";

/** An example of the citation, as the prompt shows it; the parser reads it as one, a report that only echoes it is unsourced. */
export const CITATION_EXAMPLE = "src/app.ts:42";

/** The files with no extension a citation may name. */
const CITED_PLAIN_FILES = "Makefile|Dockerfile|Rakefile|Gemfile|Procfile|Justfile|LICENSE|README";

/** A citation in a report, without the global flag (a copy with it reads a text). Group 1 is what precedes (a start
 *  of text or a character that cannot continue a path: a word, a colon, a slash or a dot before it is no citation, so
 *  `https://example.com:443` is none), group 2 the path (a slash in it, or a dot then a letter, or a known file with
 *  no extension; a backtick may close it), group 3 the place: `:42`, `:40-52`, `#L42` or `#L40-L52`. A path under the
 *  mount (`/workspace/src/a.ts:40`) is read relative, the mount left out of group 2; any other absolute path is none. */
export const CITATION_PATTERN = new RegExp(
  "(^|[^\\w:/.@~+-])(?:" + WORKSPACE + "/)?" +
    "((?:[\\w@~+.-]+(?:/[\\w@~+.-]+)+|[\\w@~+-]+\\.[A-Za-z][\\w-]*|" + CITED_PLAIN_FILES + "))`?" +
    "(:\\d+(?:-\\d+)?|#L\\d+(?:-L?\\d+)?)",
);

// ── The writer's brief ──────────────────────────────────────────────────

/** The field of a writer's brief that names its target: the header tells the turn to open the brief with it, and the
 *  writer's guard reads the path after it (writer-charter.ts writerTargetOf). */
export const WRITER_TARGET_FIELD = "Target:";

// ── The verifier's verdicts ─────────────────────────────────────────────

/** The verdicts the verifier's prompt asks for and its parser reads (verdict.ts), one per claim. */
export const VERDICT_CONFIRMED = "confirmed";
export const VERDICT_REFUTED = "refuted";
export const VERDICT_UNVERIFIABLE = "unverifiable";
export const VERDICTS = [VERDICT_CONFIRMED, VERDICT_REFUTED, VERDICT_UNVERIFIABLE] as const;
export type VerdictWord = (typeof VERDICTS)[number];

/** What stands between a verdict and its evidence on a verdict line: `<id> confirmed — src/app.ts:42 …`. */
export const VERDICT_SEPARATOR = "—";
