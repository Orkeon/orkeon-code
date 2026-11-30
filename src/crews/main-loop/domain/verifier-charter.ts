// The main loop's verifier: the read-only agent that checks the claims of the explorers' reports before the turn
// answers (docs/turn.md, "The verifier", ADR 0051). The crew entry declares it `.readOnly()` like the explorer
// (ADR 0045): a spawn of it is a read, so a `plan` turn reaches it. Plan mode, the reads of a file and of its nodes,
// the searches and the symbol lookups of the code index: what reading a cited range and the code around it takes,
// no map, no graph query, no shell, no write, no web. Fewer iterations than the explorer: it reads what is cited.

import type { Charter } from "../../../shared/domain/agents/charter.ts";
import { VERIFY_CLAIMS_TOOL, deniesEveryCall, matchesRule } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";

export const VERIFIER_TOOLS: readonly string[] = [
  "file_read", "node_outline", "node_read", "glob", "grep", "codebase_search", "symbol_source", "symbol_detail",
];

export const VERIFIER_CHARTER: Charter = {
  name: "verifier",
  role: "Read-only verifier",
  goal: "Check each claim against the lines it cites and give its verdict with the path:line that decides it",
  mode: "plan",
  tools: VERIFIER_TOOLS,
  disallowed: ["shell_command", "file_write", "edit_file", "rag_ingest", "index_codebase"],
  maxIterations: 20,
};

/**
 * Whether a turn under the session's `rules` can reach the verifier, so whether `verify_claims` is offered and the
 * header names it. As for the explorer (explorerReachable), a spawn of the read-only verifier is a read in every
 * mode: only a deny rule that matches a spawn of it refuses it, or a deny rule on every call of `verify_claims`, the
 * tool the header names. A rule on the input matches some spawns only and changes nothing here. Pure.
 */
export function verifierReachable(rules: readonly PermissionRule[]): boolean {
  const spawn = { agent: VERIFIER_CHARTER.name };
  return !rules.some((rule) => rule.effect === "deny" && matchesRule(rule, "spawn_agent", spawn)) &&
    !deniesEveryCall(rules, VERIFY_CLAIMS_TOOL);
}
