// The main loop's explorer: the read-only agent a turn reaches through `spawn_agent` (docs/turn.md, "The explorer").
// The crew entry declares it `.readOnly()` (ADR 0045): the runtime holds its acts to plan and its calls to reads.
// The runtime's spawn_agent runs an agent the crew holds, by name, never the agent that calls it: the crew entry adds
// this one at each turn. Plan mode, the code's read and search tools, no shell, no write, no index build, no web.

import type { Charter } from "../../../shared/domain/agents/charter.ts";
import { EXPLORE_PARALLEL_TOOL, matchesRule, deniesEveryCall } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";

export const EXPLORER_TOOLS: readonly string[] = [
  "file_read", "node_outline", "node_read", "directory_read", "glob", "grep", "codebase_map", "codebase_search",
  "structural_search", "symbol_source", "symbol_detail", "impact_analysis", "dependency_graph",
];

export const EXPLORER_CHARTER: Charter = {
  name: "explorer",
  role: "Read-only explorer",
  goal: "Survey the part of the project a brief names and report what it found, each fact with its path:line",
  mode: "plan",
  tools: EXPLORER_TOOLS,
  disallowed: ["shell_command", "file_write", "edit_file", "rag_ingest", "index_codebase"],
  maxIterations: 30,
};

/**
 * Whether a turn under the session's `rules` can spawn the explorer, so whether the header names it. The crew
 * declares the explorer read-only, so a spawn of it is a read: the runtime lets it through in every mode, `plan`
 * and `dontAsk` included, without a question or an allow rule. Only a deny rule that matches a spawn of the explorer
 * refuses it, in every mode; a rule on the brief (`input`) matches only some spawns and changes nothing here. The
 * header's lines on the explorer name `explore_parallel` beside `spawn_agent`, so a deny rule on every call of that
 * tool leaves the explorer unnamed too. Pure.
 */
export function explorerReachable(rules: readonly PermissionRule[]): boolean {
  const spawn = { agent: EXPLORER_CHARTER.name };
  return !rules.some((rule) => rule.effect === "deny" && matchesRule(rule, "spawn_agent", spawn)) &&
    !deniesEveryCall(rules, EXPLORE_PARALLEL_TOOL);
}
