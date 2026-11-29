// The briefs writerTargetOf reads, and the calls writerCallRefusal judges against one target.

export interface TargetCase {
  name: string;
  brief: string;
  target: string | null;
}

export const TARGET_CASES: readonly TargetCase[] = [
  { name: "reads a relative target under /workspace", brief: "Target: docs/report.md\nOutline: one", target: "/workspace/docs/report.md" },
  { name: "reads an absolute target as given", brief: "Target: /workspace/out/a.md", target: "/workspace/out/a.md" },
  { name: "reads a target in backticks", brief: "Write it.\nTarget: `docs/r.md`\n", target: "/workspace/docs/r.md" },
  { name: "resolves the dots of a target", brief: "Target: docs/../notes/./r.md", target: "/workspace/notes/r.md" },
  { name: "names no target on a brief without the line", brief: "Write the report at docs/r.md", target: null },
  { name: "names no target on a blank one", brief: "Target:   \nOutline", target: null },
  { name: "names no target when two lines name one", brief: "Target: a.md\nTarget: b.md", target: null },
];

export const TARGET = "/workspace/docs/report.md";

export interface CallCase {
  name: string;
  tool: string;
  input: unknown;
  refused: boolean;
}

export const CALL_CASES: readonly CallCase[] = [
  { name: "lets a file_write of the target through", tool: "file_write", input: { path: "docs/report.md", content: "x" }, refused: false },
  { name: "lets an edit_file of the target's absolute path through", tool: "edit_file", input: { path: "/workspace/docs/report.md" }, refused: false },
  { name: "lets a read of another file through", tool: "file_read", input: { path: "src/app.ts" }, refused: false },
  { name: "lets a grep through", tool: "grep", input: { pattern: "x" }, refused: false },
  { name: "refuses a file_write of another file", tool: "file_write", input: { path: "docs/other.md", content: "x" }, refused: true },
  { name: "refuses a write that climbs out of the target's folder", tool: "file_write", input: { path: "docs/../README.md" }, refused: true },
  { name: "refuses a write with no path", tool: "edit_file", input: {}, refused: true },
  { name: "refuses the shell", tool: "shell_command", input: { command: "echo x > docs/report.md" }, refused: true },
  { name: "refuses an edit_batch, even on the target", tool: "edit_batch", input: { operations: [{ path: "docs/report.md" }] }, refused: true },
  { name: "refuses a spawn of another agent", tool: "spawn_agent", input: { agent: "explorer" }, refused: true },
];
