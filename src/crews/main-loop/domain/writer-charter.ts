// The main loop's writer: the agent a turn reaches through `spawn_agent` to write one document (docs/turn.md, "The
// writer"). Unlike the explorer it writes, so it is never declared read-only: a turn reaches it only in a mode that
// edits, and the runtime runs it under the stricter of its own mode and the turn's. It writes one file, the target its
// brief names: every other write is refused by its act's callback (writer-guard.ts writerCallRefusal), whatever its tool offers.

import type { Charter } from "../../../shared/domain/agents/charter.ts";
import { deniesEveryCall, matchesRule } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { policyFor } from "../../../shared/domain/agent-policy/mode-policy.ts";

/** The writer's reads, to take in the material its brief cites. */
export const WRITER_READ_TOOLS: readonly string[] = ["file_read", "node_outline", "node_read", "directory_read", "glob", "grep"];
/** The writer's writes, each on one file named by `path`: the target alone. */
export const WRITER_WRITE_TOOLS: readonly string[] = ["file_write", "edit_file"];
export const WRITER_TOOLS: readonly string[] = [...WRITER_READ_TOOLS, ...WRITER_WRITE_TOOLS];

export const WRITER_CHARTER: Charter = {
  name: "writer",
  role: "Document writer",
  goal: "Write the one document a brief names, at its target path, from the material the brief hands over",
  // The runtime runs a spawned child under the stricter of its own mode and its spawner's: under `default` the gate
  // still asks before the write, under `bypassPermissions` the writer stays at accepting edits.
  mode: "acceptEdits",
  tools: WRITER_TOOLS,
  disallowed: [
    "shell_command", "edit_batch", "structural_rewrite", "node_replace", "node_insert", "node_ensure", "rag_ingest",
    "index_codebase",
  ],
  maxIterations: 20,
};

/**
 * Whether a turn in `mode` under the session's `rules` can spawn the writer, so whether the header names it and the
 * crew holds it. A spawn of an agent that is not read-only is an edit: the runtime refuses it in `plan` and `dontAsk`,
 * and a writer spawned there would run under a mode that writes nothing. A deny rule that matches a spawn of the
 * writer refuses it in every mode; a rule on the brief (`input`) matches only some spawns and changes nothing. A
 * writer with neither of its writes left (deny rules on every call of both) would write nothing. Pure.
 */
export function writerReachable(mode: string, rules: readonly PermissionRule[]): boolean {
  if (policyFor(mode).readOnly) return false;
  const spawn = { agent: WRITER_CHARTER.name };
  return !rules.some((rule) => rule.effect === "deny" && matchesRule(rule, "spawn_agent", spawn)) &&
    !WRITER_WRITE_TOOLS.every((tool) => deniesEveryCall(rules, tool));
}
