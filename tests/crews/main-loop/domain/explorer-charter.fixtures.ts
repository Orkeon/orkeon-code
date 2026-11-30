// The session rules explorerReachable judges, and whether a spawn of the explorer gets through. The mode is not an
// input: a spawn of the read-only explorer is a read in every mode, so only a deny rule that matches it decides.
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";

export interface ReachableCase {
  name: string;
  rules: readonly PermissionRule[];
  reachable: boolean;
}

export const REACHABLE_CASES: readonly ReachableCase[] = [
  { name: "is reachable under no rule, a spawn of it being a read", rules: [], reachable: true },
  {
    name: "is reachable under an allow rule on spawn_agent, which changes nothing",
    rules: [{ effect: "allow", tool: "spawn_agent" }],
    reachable: true,
  },
  {
    name: "is not reachable under a deny rule on the whole of spawn_agent",
    rules: [{ effect: "deny", tool: "spawn_agent" }],
    reachable: false,
  },
  {
    name: "is not reachable under a stored deny rule spelling the spawn's agent Agent",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "Agent", pattern: "explorer" }],
    reachable: false,
  },
  {
    name: "is not reachable under a deny rule on the explorer's name, an allow rule beside it",
    rules: [{ effect: "allow", tool: "spawn_agent" }, { effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "explorer" }],
    reachable: false,
  },
  {
    name: "is not reachable under a deny rule whose pattern matches the explorer's name",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "expl*" }],
    reachable: false,
  },
  {
    name: "stays reachable under a deny rule on some briefs only",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "input", pattern: "*secret*" }],
    reachable: true,
  },
  {
    name: "stays reachable under a deny rule on another agent's name",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "coder" }],
    reachable: true,
  },
  {
    name: "is not reachable under a deny rule on the whole of explore_parallel, which the header names beside it",
    rules: [{ effect: "deny", tool: "explore_parallel" }],
    reachable: false,
  },
  {
    name: "stays reachable under a deny rule on some calls of explore_parallel only",
    rules: [{ effect: "deny", tool: "explore_parallel", argument: "briefs", pattern: "*secret*" }],
    reachable: true,
  },
  {
    name: "stays reachable under a deny rule on another tool",
    rules: [{ effect: "deny", tool: "file_write" }],
    reachable: true,
  },
];
