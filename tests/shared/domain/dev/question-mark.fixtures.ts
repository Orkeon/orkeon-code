// The question endings the question-mark predicate accepts and refuses.

export interface EndingCase { name: string; text: string; expected: boolean }

export const ENDING_CASES: readonly EndingCase[] = [
  { name: "accepts the ASCII question mark", text: "Keep the cache?", expected: true },
  { name: "accepts the full-width question mark", text: "缓存保留吗？", expected: true },
  { name: "accepts the Arabic question mark", text: "هل نبقي؟", expected: true },
  { name: "refuses a sentence closed by a full stop", text: "Keep the cache.", expected: false },
  { name: "refuses a mark followed by text", text: "Keep the cache? yes", expected: false },
  { name: "refuses an empty text", text: "", expected: false },
];
