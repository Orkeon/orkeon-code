// The texts folded, put on one line and cut, and what each gives.

export interface CutCase { name: string; text: string; max: number; expected: string }
export interface TextCase { name: string; text: string; expected: string }

export const FOLD_CASES: readonly TextCase[] = [
  { name: "an upper-case accented letter", text: "É", expected: "e" },
  { name: "a cedilla", text: "ç", expected: "c" },
  { name: "a word with a grave accent", text: "Règle", expected: "regle" },
];

export const ONE_LINE_CASES: readonly TextCase[] = [
  { name: "joins the lines with one space", text: "fix\n  the parser", expected: "fix the parser" },
  { name: "trims both ends", text: "\t fix it \r\n", expected: "fix it" },
  { name: "is empty for blanks alone", text: " \n ", expected: "" },
];

export const CUT_AT_WORD_CASES: readonly CutCase[] = [
  { name: "keeps a text that fits", text: "Retirer les anciens chemins", max: 30, expected: "Retirer les anciens chemins" },
  { name: "cuts at the last word that fits, with an ellipsis", text: "Retirer les anciens chemins d'export", max: 25, expected: "Retirer les anciens…" },
  { name: "cuts inside a word when no space falls past half", text: "Réexportationinterminable du lot", max: 12, expected: "Réexportati…" },
  { name: "never splits a surrogate pair", text: `${"a".repeat(8)}😀bcd`, max: 10, expected: `${"a".repeat(8)}…` },
];

/** Texts sliced by sliceWhole at `max` units, and what is kept. */
export const SLICE_WHOLE_CASES: readonly CutCase[] = [
  { name: "slices at the limit between two characters", text: "abcdef", max: 4, expected: "abcd" },
  { name: "stops before a surrogate pair the limit would split", text: "abc\u{1F600}d", max: 4, expected: "abc" },
  { name: "keeps a surrogate pair that ends at the limit", text: "abc\u{1F600}d", max: 5, expected: "abc\u{1F600}" },
];
