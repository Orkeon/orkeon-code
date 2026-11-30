// The calls of the turn that count as its own reads, and those that do not.

export const OWN_READ_CASES: ReadonlyArray<{ name: string; tool: string; read: boolean }> = [
  { name: "counts a file_read", tool: "file_read", read: true },
  { name: "counts a grep", tool: "grep", read: true },
  { name: "counts a codebase_search", tool: "codebase_search", read: true },
  { name: "counts a tool named in another case", tool: "Glob", read: true },
  { name: "does not count a spawn_agent", tool: "spawn_agent", read: false },
  { name: "does not count an explore_parallel", tool: "explore_parallel", read: false },
  { name: "does not count a file_write", tool: "file_write", read: false },
];

export const REMINDS_AT_CASES: ReadonlyArray<{ name: string; reads: number; reminds: boolean }> = [
  { name: "does not remind at the seventh read", reads: 7, reminds: false },
  { name: "reminds at the eighth read", reads: 8, reminds: true },
  { name: "does not remind again at the ninth read", reads: 9, reminds: false },
];
