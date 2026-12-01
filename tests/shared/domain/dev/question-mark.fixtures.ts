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

export interface StripCase { name: string; text: string; expected: string }

export const STRIP_CASES: readonly StripCase[] = [
  { name: "strips a final ASCII question mark", text: "Keep the cache?", expected: "Keep the cache" },
  { name: "strips a final full-width question mark", text: "缓存保留吗？", expected: "缓存保留吗" },
  { name: "strips a final Arabic question mark", text: "هل نبقي؟", expected: "هل نبقي" },
  { name: "strips repeated marks and the spaces before them", text: "Keep the cache ? ？", expected: "Keep the cache" },
  { name: "keeps a mark followed by text", text: "Keep the cache? yes", expected: "Keep the cache? yes" },
  { name: "keeps a text without a mark", text: "Keep the cache.", expected: "Keep the cache." },
];
