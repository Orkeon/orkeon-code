// The counts of number-words.test.ts and the words the header gives them.

/** A count the header can state, and its word. */
export const WORDED_COUNTS: readonly { n: number; word: string }[] = [
  { n: 0, word: "zero" },
  { n: 3, word: "three" },
  { n: 8, word: "eight" },
  { n: 12, word: "twelve" },
];

/** A count with no word: past the table, negative, or not whole. */
export const UNWORDED_COUNTS: readonly number[] = [13, -1, 2.5];
