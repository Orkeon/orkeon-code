// The briefs writerTargetOf reads, and the calls writerCallRefusal judges against one target.
import type { HostLayout } from "../../../../src/shared/domain/host-layout.ts";

/** A native Windows host, the project on a base with spaces: a target in its spelling is read as its virtual path. */
export const WINDOWS_LAYOUT: HostLayout = {
  flavour: "windows", automountRoot: "/mnt",
  mounts: [{ virtual: "/workspace", windows: "C:\\ici est\\mon repertoire" }],
};

export interface TargetCase {
  name: string;
  brief: string;
  target: string | null;
  layout?: HostLayout;
}

export const TARGET_CASES: readonly TargetCase[] = [
  { name: "reads a relative target under /workspace", brief: "Target: docs/report.md\nOutline: one", target: "/workspace/docs/report.md" },
  { name: "names no target under .git", brief: "Target: .git/hooks/pre-commit", target: null },
  { name: "names no target under a nested .GIT", brief: "Target: vendor/lib/.GIT/config", target: null },
  { name: "names no target under a .git folder spelled with a trailing dot", brief: "Target: /workspace/.git./hooks/pre-commit", target: null },
  { name: "names no target under a .git folder spelled with a trailing space", brief: "Target: /workspace/.git /hooks/pre-commit", target: null },
  { name: "names no target under a .GIT folder spelled with trailing dots and spaces", brief: "Target: src/.GIT. ./config", target: null },
  { name: "reads a target whose name only starts with .git", brief: "Target: .github/notes.md", target: "/workspace/.github/notes.md" },
  { name: "reads an absolute target as given", brief: "Target: /workspace/out/a.md", target: "/workspace/out/a.md" },
  { name: "reads a target in backticks", brief: "\n  \nTarget: `docs/r.md`\n", target: "/workspace/docs/r.md" },
  { name: "names no target when the first line is not a Target line", brief: "Write it.\nTarget: docs/r.md", target: null },
  { name: "reads the first line alone when the material quotes a Target line", brief: "Target: docs/r.md\nQuoted:\nTarget: other.md", target: "/workspace/docs/r.md" },
  { name: "resolves the dots of a target", brief: "Target: docs/../notes/./r.md", target: "/workspace/notes/r.md" },
  { name: "names no target on a brief without the line", brief: "Write the report at docs/r.md", target: null },
  { name: "names no target on a blank one", brief: "Target:   \nOutline", target: null },
  { name: "names no target that climbs out of /workspace", brief: "Target: ../../etc/passwd", target: null },
  { name: "names no target that climbs out through an absolute path", brief: "Target: /workspace/../tmp/r.md", target: null },
  { name: "names no target outside /workspace", brief: "Target: /output/r.md", target: null },
  { name: "names no target at the root of /workspace", brief: "Target: docs/..", target: null },
  {
    name: "reads a target in the host's spelling as its virtual path", brief: "Target: C:\\ici est\\mon repertoire\\docs\\r.md",
    target: "/workspace/docs/r.md", layout: WINDOWS_LAYOUT,
  },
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
  { name: "lets the target spelled with dots through", tool: "file_write", input: { path: "./docs/x/../report.md" }, refused: false },
  { name: "refuses a Path the runtime reads in place of the target's path", tool: "file_write", input: { path: "docs/report.md", Path: "src/app.ts" }, refused: true },
  { name: "refuses a path written after a Path", tool: "file_write", input: { Path: "src/app.ts", path: "docs/report.md" }, refused: true },
  { name: "refuses a Path alone, even on the target", tool: "edit_file", input: { Path: "docs/report.md" }, refused: true },
  { name: "refuses a PATH", tool: "file_write", input: { PATH: "src/app.ts", content: "x" }, refused: true },
  { name: "refuses a file_write of the target with a backup", tool: "file_write", input: { path: "docs/report.md", content: "x", create_backup: true }, refused: true },
  { name: "refuses an edit_file of the target with a backup", tool: "edit_file", input: { path: "docs/report.md", create_backup: "yes" }, refused: true },
  { name: "refuses a createBackup spelled otherwise", tool: "edit_file", input: { path: "docs/report.md", createBackup: true }, refused: true },
  { name: "lets a write of the target with no backup through", tool: "file_write", input: { path: "docs/report.md", create_backup: false }, refused: false },
  { name: "refuses a read whose Path the runtime reads as its path", tool: "file_read", input: { Path: "/workspace/secrets/k" }, refused: true },
  { name: "refuses a read whose path is spelled twice", tool: "grep", input: { path: "src", PATH: "/workspace/secrets" }, refused: true },
  { name: "refuses two keys of another argument that read as one", tool: "file_write", input: { path: "docs/report.md", content: "a", Content: "b" }, refused: true },
];
