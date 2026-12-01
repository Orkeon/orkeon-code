// The texts cutAtWord and cutAtBreak are tested on, and what each is cut to.

export interface CutCase { name: string; text: string; max: number; expected: string | undefined }

export const CUT_AT_WORD_CASES: readonly CutCase[] = [
  { name: "keeps a text that fits", text: "Retirer les anciens chemins", max: 30, expected: "Retirer les anciens chemins" },
  { name: "cuts at the last word that fits, with an ellipsis", text: "Retirer les anciens chemins d'export", max: 25, expected: "Retirer les anciens…" },
  { name: "cuts inside a word when no space falls past half", text: "Réexportationinterminable du lot", max: 12, expected: "Réexportati…" },
  { name: "never splits a surrogate pair", text: `${"a".repeat(8)}😀bcd`, max: 10, expected: `${"a".repeat(8)}…` },
];

export const CUT_AT_BREAK_CASES: readonly CutCase[] = [
  { name: "keeps a name that fits", text: "exporte_le_lot", max: 20, expected: "exporte_le_lot" },
  { name: "cuts an identifier at its last underscore that fits", text: "exporte_chaque_lot_par_le_service_unique", max: 30, expected: "exporte_chaque_lot_par_le" },
  { name: "cuts a sentence at its last space that fits", text: "exporte chaque lot par le service unique", max: 30, expected: "exporte chaque lot par le" },
  { name: "keeps a break right after the limit", text: "exporte_le_lot_unique", max: 14, expected: "exporte_le_lot" },
  { name: "has no cut for a camel-case identifier", text: "exporteChaqueLotParLeServiceUnique", max: 20, expected: undefined },
];

export interface CutsApartCase { name: string; texts: readonly string[]; max: number; expected: readonly string[] }

/** Lists of names cut at `max` by cutAtWord, and what cutsApart keeps of them. */
export const CUTS_APART_CASES: readonly CutsApartCase[] = [
  { name: "cuts names whose cuts stay apart", texts: ["Retirer les anciens chemins", "Garder les nouveaux chemins"], max: 21, expected: ["Retirer les anciens…", "Garder les nouveaux…"] },
  { name: "keeps whole two names a cut would make one", texts: ["Rejette le client premium", "Rejette le client standard"], max: 21, expected: ["Rejette le client premium", "Rejette le client standard"] },
  { name: "keeps whole a name whose cut equals another name", texts: ["Rejette le client…", "Rejette le client standard"], max: 21, expected: ["Rejette le client…", "Rejette le client standard"] },
  { name: "cuts a name its own repeat shares", texts: ["Rejette le client standard", "Rejette le client standard"], max: 21, expected: ["Rejette le client…", "Rejette le client…"] },
];

/** Texts sliced by sliceWhole at `max` units, and what is kept. */
export const SLICE_WHOLE_CASES: readonly CutCase[] = [
  { name: "slices at the limit between two characters", text: "abcdef", max: 4, expected: "abcd" },
  { name: "stops before a surrogate pair the limit would split", text: "abc\u{1F600}d", max: 4, expected: "abc" },
  { name: "keeps a surrogate pair that ends at the limit", text: "abc\u{1F600}d", max: 5, expected: "abc\u{1F600}" },
];
