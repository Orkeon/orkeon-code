// The children of the turn childCallbacks guards, the session's rule on secrets, and the calls whose keys the host's
// gate or path lists would read otherwise than the tool.
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";

export const MEMORY_DIR = ".orkeon/memory";
export const WRITER_TARGET = "/workspace/docs/report.md";

/** A session rule on file_read's path, as `deny file_read path=/workspace/secrets*` writes it. */
export const SECRETS_RULES: readonly PermissionRule[] = [
  { effect: "deny", tool: "file_read", argument: "path", pattern: "/workspace/secrets*" },
];

/** Each child of the turn, the writer with its target. */
export const CHILD_KINDS: ReadonlyArray<{ kind: string; target?: string }> = [
  { kind: "explorer" },
  { kind: "verifier" },
  { kind: "writer", target: WRITER_TARGET },
];

/** Calls with a key spelled otherwise or twice, and the key each is refused on. */
export const CRAFTED_KEY_CALLS: ReadonlyArray<{ name: string; call: { name: string; input: unknown }; key: string }> = [
  { name: "refuses a file_read whose Path a session rule would miss", call: { name: "file_read", input: { Path: "/workspace/secrets/k" } }, key: "Path" },
  { name: "refuses a file_read whose path is spelled twice", call: { name: "file_read", input: { path: "/workspace/src/a.ts", PATH: "/workspace/secrets/k" } }, key: "PATH" },
  { name: "refuses a directory_read whose rootPath the path lists would miss", call: { name: "directory_read", input: { rootPath: "/workspace/secrets" } }, key: "rootPath" },
  { name: "refuses a grep whose Path the path lists would miss", call: { name: "grep", input: { pattern: "key", Path: "/workspace/secrets" } }, key: "Path" },
];

export const PLAIN_READ = { name: "file_read", input: { path: "/workspace/src/a.ts" } };

/** A spawn_agent of the explorer, and one of the verifier, as the turn calls them. */
export const EXPLORER_SPAWN = { name: "spawn_agent", input: { agent: "explorer", input: "survey" } };
export const VERIFIER_SPAWN = { name: "spawn_agent", input: { agent: "verifier", input: "c1: a" } };

/** An explore_parallel call of the turn: a fan-out, never one of its own reads. */
export const FAN_OUT_CALL = { name: "explore_parallel", input: { briefs: [{ question: "q" }] } };

/** The text a read returns in these tests. */
export const READ_RESULT = "--- BEGIN Tool Result: file_read ---\n{}\n--- END Tool Result: file_read ---";

/** Runs `count` calls of `call` through an act, each with READ_RESULT: the reads before the one under test. */
export async function resultsBefore(
  act: { onToolResult: (call: { name: string; input: unknown }, result: unknown) => Promise<unknown> },
  call: { name: string; input: unknown }, count: number,
): Promise<void> {
  for (let i = 0; i < count; i++) await act.onToolResult(call, READ_RESULT);
}
