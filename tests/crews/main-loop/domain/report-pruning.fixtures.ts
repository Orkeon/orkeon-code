// The reports, scores and expected results of the pruning of explore_parallel's joined reports.
import type { JudgedReport } from "../../../../src/crews/main-loop/domain/report-pruning.ts";
import type { DecisionAnswers } from "../../../../src/shared/domain/decision/questions.ts";

/** How a report reads as sections. */
export const SECTION_CASES: readonly { readonly name: string; readonly text: string; readonly sections: string[] }[] = [
  { name: "splits a report at its blank lines", text: "one at a.ts:1\n\ntwo\nmore\n\n\nthree", sections: ["one at a.ts:1", "two\nmore", "three"] },
  { name: "joins a heading alone to the block after it", text: "## Callers\n\n- a.ts:1\n\nend", sections: ["## Callers\n\n- a.ts:1", "end"] },
  { name: "keeps a fenced block whole across its blank lines", text: "see\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n\nend", sections: ["see", "```ts\nconst a = 1;\n\nconst b = 2;\n```", "end"] },
  { name: "splits a report written with CRLF line ends at its blank lines", text: "one\r\n\r\ntwo\r\nmore\r\n\r\nthree", sections: ["one", "two\nmore", "three"] },
  { name: "keeps the indentation of the first line of an indented code block", text: "see\n\n    const a = 1;\n    const b = 2;\n\nend", sections: ["see", "    const a = 1;\n    const b = 2;", "end"] },
  { name: "reads no section in an empty report", text: "  \n\n ", sections: [] },
];

/** `chars` characters of `letter`, one section. */
export const section = (letter: string, chars: number): string => letter.repeat(chars);

/** Two reports to cut from, and what `sectionsToCut` answers for each excess. */
export const CUT_CASES: readonly { readonly name: string; readonly reports: JudgedReport[]; readonly excess: number; readonly cuts: number[][] }[] = [
  {
    name: "cuts the lowest score first and stops once the excess is freed",
    reports: [{ sections: [section("a", 100), section("b", 100), section("c", 100)], scores: [0.9, 0.1, 0.5] }],
    excess: 20, cuts: [[1]],
  },
  {
    name: "counts the separator and the cut mark in what a cut frees",
    reports: [{ sections: [section("a", 100), section("b", 100), section("c", 100)], scores: [0.9, 0.1, 0.5] }],
    excess: 50, cuts: [[1, 2]],
  },
  {
    name: "cuts across reports, the lowest scores first, until the excess is freed",
    reports: [
      { sections: [section("a", 100), section("b", 100)], scores: [0.9, 0.2] },
      { sections: [section("c", 100), section("d", 100)], scores: [0.1, 0.8] },
    ],
    excess: 150, cuts: [[1], [0]],
  },
  {
    name: "never cuts the last section a report keeps",
    reports: [{ sections: [section("a", 100), section("b", 100)], scores: [0.1, 0.2] }],
    excess: 1_000, cuts: [[0]],
  },
  {
    name: "never cuts a section with no score",
    reports: [{ sections: [section("a", 100), section("b", 100), section("c", 100)], scores: [null, 0.3, null] }],
    excess: 1_000, cuts: [[1]],
  },
  {
    name: "cuts the later section first between equal scores",
    reports: [{ sections: [section("a", 100), section("b", 100), section("c", 100)], scores: [0.4, 0.4, 0.9] }],
    excess: 20, cuts: [[1]],
  },
  {
    name: "cuts nothing when there is no excess",
    reports: [{ sections: [section("a", 100), section("b", 100)], scores: [0.1, 0.9] }],
    excess: 0, cuts: [[]],
  },
];

/** A report of three sections, the middle one cut: what remains, its citation named in the mark. */
export const THREE_SECTIONS = ["gate at src/gate.ts:10", "old notes at src/old.ts:3 and src/gate.ts:10", "end"];
export const MIDDLE_CUT =
  "gate at src/gate.ts:10\n\nend\n\n[1 section of this report cut as the least relevant to its question; it cited src/old.ts:3]";

/** What the decision model answers for three sections: s2 is not answered as a yes or no. */
export const PARTIAL_ANSWERS: DecisionAnswers = {
  s1: { type: "noul", probability: 0.8 },
  s2: { type: "score", score: 2, confidence: 0.9 },
  s3: { type: "noul", probability: 0.1 },
};

/** A report whose second section cites `count` files the first does not: src/f1.ts:1 to src/f<count>.ts:1. */
export const manyCitedSections = (count: number): string[] =>
  ["kept", Array.from({ length: count }, (_, i) => `src/f${i + 1}.ts:1`).join(" "), "end"];

/** The mark of that report cut of its second section, with 14 citations: 12 named, the 2 others counted. */
export const MANY_CITED_CUT =
  "kept\n\nend\n\n[1 section of this report cut as the least relevant to its question; it cited " +
  Array.from({ length: 12 }, (_, i) => `src/f${i + 1}.ts:1`).join(", ") + " +2 more]";

/** Two reports of sections that cite many files, judged, and the excess their cut must free. */
export const CITED_REPORTS: JudgedReport[] = [
  { sections: [section("a", 400), Array.from({ length: 30 }, (_, i) => `src/long/path/to/file${i}.ts:1`).join(" "), section("c", 400)], scores: [0.9, 0.1, 0.8] },
  { sections: [section("d", 400), section("e", 300)], scores: [0.9, 0.2] },
];
export const CITED_EXCESS = 500;
