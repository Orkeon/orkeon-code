import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";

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

export interface RuledKeyCase {
  name: string;
  rules: readonly PermissionRule[];
  tool: string;
  input: unknown;
  key: string | null;
}

const DENY_EXPLORER: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "explorer" };
const DENY_TARGET: PermissionRule = { effect: "deny", tool: "spawn_agent", argument: "input", pattern: "Target: docs/*" };
const DENY_WRITE: PermissionRule = { effect: "deny", tool: "file_write", argument: "path", pattern: "src/*" };
const DENY_FILE_PATH: PermissionRule = { effect: "deny", tool: "mytool", argument: "filePath", pattern: "x" };

/** Crafted keys of a call against the rules the gate reads them by: what the gate would miss, and what it reads. */
export const RULED_KEY_CASES: readonly RuledKeyCase[] = [
  { name: "finds an Agent under a rule on the spawn's agent", rules: [DENY_EXPLORER], tool: "spawn_agent", input: { Agent: "explorer", input: "a" }, key: "Agent" },
  { name: "finds an AGENT of a spawn without any rule", rules: [], tool: "spawn_agent", input: { AGENT: "verifier", input: "a" }, key: "AGENT" },
  { name: "finds an Input under a rule on the spawn's input", rules: [DENY_TARGET], tool: "spawn_agent", input: { agent: "writer", Input: "Target: docs/a.md" }, key: "Input" },
  { name: "finds two agents of one spawn", rules: [], tool: "spawn_agent", input: { agent: "explorer", Agent: "writer" }, key: "Agent" },
  { name: "finds a Spawn_Agent tool name read as spawn_agent", rules: [], tool: "Spawn_Agent", input: { Agent: "writer" }, key: "Agent" },
  { name: "finds a Path under a rule on file_write's path", rules: [DENY_WRITE], tool: "file_write", input: { Path: "src/a.ts", content: "x" }, key: "Path" },
  { name: "leaves a spawn spelled as named", rules: [DENY_EXPLORER], tool: "spawn_agent", input: { agent: "explorer", input: "a" }, key: null },
  { name: "leaves a Path of file_write no rule reads", rules: [DENY_EXPLORER], tool: "file_write", input: { Path: "src/a.ts" }, key: null },
  { name: "leaves an input that is not an object", rules: [DENY_WRITE], tool: "file_write", input: "src/a.ts", key: null },
  { name: "leaves a spawn's agent under a stored rule spelling it Agent", rules: [{ ...DENY_EXPLORER, argument: "Agent" }], tool: "spawn_agent", input: { agent: "explorer" }, key: null },
  { name: "finds a Path under a rule spelling file_write's path PATH", rules: [{ ...DENY_WRITE, argument: "PATH" }], tool: "file_write", input: { Path: "src/a.ts" }, key: "Path" },
  { name: "leaves a file_path under a rule on an extra tool's filePath", rules: [DENY_FILE_PATH], tool: "mytool", input: { file_path: "x" }, key: null },
  { name: "finds a filePath beside a file_path under a rule on an extra tool's filePath", rules: [DENY_FILE_PATH], tool: "mytool", input: { file_path: "x", filePath: "y" }, key: "filePath" },
  { name: "finds a filepath under a rule on an extra tool's file_path", rules: [{ ...DENY_FILE_PATH, argument: "file_path" }], tool: "mytool", input: { filepath: "x" }, key: "filepath" },
  { name: "finds a file-path under a rule on an extra tool's file_path", rules: [{ ...DENY_FILE_PATH, argument: "file_path" }], tool: "mytool", input: { "file-path": "x" }, key: "file-path" },
  { name: "leaves a FilePath under a rule on an extra tool's file_path", rules: [{ ...DENY_FILE_PATH, argument: "file_path" }], tool: "mytool", input: { FilePath: "x" }, key: null },
  { name: "finds a file_path under a rule on an extra tool's filepath", rules: [{ ...DENY_FILE_PATH, argument: "filepath" }], tool: "mytool", input: { file_path: "x" }, key: "file_path" },
];
