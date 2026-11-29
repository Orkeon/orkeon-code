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
  { name: "reads no citation from a report without one", report: "the shell is built early, at start", expected: [] },
  { name: "reads no citation from a path with no line", report: "look in src/shell.ts", expected: [] },
];

/** A report that cites nothing. */
export const UNSOURCED_REPORT = "the shell is built early";

/** A report that cites one line. */
export const SOURCED_REPORT = "the shell is built at src/shell.ts:12";
