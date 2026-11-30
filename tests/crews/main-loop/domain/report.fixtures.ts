// The reports reportCitations reads, and the citations each carries.
import { CITATION_EXAMPLE } from "../../../../src/crews/main-loop/domain/markers.ts";

export interface CitationCase {
  name: string;
  report: string;
  expected: string[];
}

export const CITATION_CASES: readonly CitationCase[] = [
  { name: "reads the example the explorer's prompt shows as a citation", report: `see ${CITATION_EXAMPLE}`, expected: [CITATION_EXAMPLE] },
  {
    name: "reads every citation once, in the order they first appear, a range of lines included",
    report: "built at `src/shell.ts:12`, called from lib/run.ts:40-52 and again src/shell.ts:12.",
    expected: ["src/shell.ts:12", "lib/run.ts:40-52"],
  },
  { name: "reads a file at the root by its extension", report: "set in package.json:7", expected: ["package.json:7"] },
  { name: "reads a known file with no extension", report: "the target is in Makefile:12", expected: ["Makefile:12"] },
  { name: "reads a GitHub style line anchor", report: "see src/a.ts#L42 and lib/b.ts#L3-L9", expected: ["src/a.ts#L42", "lib/b.ts#L3-L9"] },
  { name: "reads a backticked path followed by its line", report: "see `src/a.ts`:42", expected: ["src/a.ts:42"] },
  { name: "reads a citation after a dot-slash", report: "see ./src/a.ts:7", expected: ["./src/a.ts:7"] },
  {
    name: "reads a path under the mount relative to it",
    report: "see /workspace/src/a/guard.ts:40 and `/workspace/Makefile:3`",
    expected: ["src/a/guard.ts:40", "Makefile:3"],
  },
  { name: "reads no citation from an absolute path outside the mount", report: "see /etc/hosts.conf:3 and /workspaces/a.ts:1", expected: [] },
  { name: "reads no citation from a URL whose path holds the mount", report: "see https://x.org/workspace/a.ts:12", expected: [] },
  { name: "reads no citation from a URL with a port", report: "served at http://x:80 and https://example.com:443", expected: [] },
  { name: "reads no citation from a URL whose path has a line shape", report: "see https://example.com/a.ts:12", expected: [] },
  { name: "reads no citation from a version or a time", report: "since v1.2:3 and at 12.30:45", expected: [] },
  { name: "reads no citation from a name with no dot or slash", report: "see shell:12", expected: [] },
  { name: "reads no citation from a report without one", report: "the shell is built early, at start", expected: [] },
  { name: "reads no citation from a path with no line", report: "look in src/shell.ts", expected: [] },
];

/** A report that cites nothing. */
export const UNSOURCED_REPORT = "the shell is built early";

/** A report that only echoes the example the explorer's prompt shows. */
export const ECHOED_EXAMPLE_REPORT = `cite ${CITATION_EXAMPLE} as you go`;

/** A report that cites one line. */
export const SOURCED_REPORT = "the shell is built at src/shell.ts:12";
