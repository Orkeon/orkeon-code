// The inputs ambiguousInputKey reads against the arguments a guard checks: a key the runtime would read as one of
// them though spelled otherwise, two keys it would read as one, and inputs it reads one way.

export interface AmbiguousKeyCase {
  name: string;
  input: Readonly<Record<string, unknown>>;
  names: readonly string[];
  key: string | null;
}

export const AMBIGUOUS_KEY_CASES: readonly AmbiguousKeyCase[] = [
  { name: "finds a Path read as path", input: { Path: "src/app.ts" }, names: ["path"], key: "Path" },
  { name: "finds a PATH read as path", input: { PATH: "src/app.ts" }, names: ["path"], key: "PATH" },
  { name: "finds a Path written after a path", input: { path: "docs/r.md", Path: "src/app.ts" }, names: ["path"], key: "Path" },
  { name: "finds a path written after a Path", input: { Path: "src/app.ts", path: "docs/r.md" }, names: ["path"], key: "Path" },
  { name: "finds a dryRun read as dry_run", input: { dryRun: false }, names: ["dry_run"], key: "dryRun" },
  { name: "finds two keys of an argument it does not check that read as one", input: { content: "a", Content: "b" }, names: ["path"], key: "Content" },
  { name: "leaves a path spelled as named", input: { path: "docs/r.md", content: "x", append: true }, names: ["path"], key: null },
  { name: "leaves a file_path, another argument", input: { path: "docs/r.md", file_path: "src/app.ts" }, names: ["path"], key: null },
  { name: "leaves an input without the argument", input: { content: "x" }, names: ["path"], key: null },
];
