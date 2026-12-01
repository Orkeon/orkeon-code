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
