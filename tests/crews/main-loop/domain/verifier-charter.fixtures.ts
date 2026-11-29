// The session rules verifierReachable judges, and whether a spawn of the verifier gets through. As for the explorer,
// the mode is not an input: a spawn of the read-only verifier is a read in every mode.
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";

export interface ReachableCase {
  name: string;
  rules: readonly PermissionRule[];
  reachable: boolean;
}

export const VERIFIER_REACHABLE_CASES: readonly ReachableCase[] = [
  { name: "is reachable under no rule, a spawn of it being a read", rules: [], reachable: true },
  {
    name: "is not reachable under a deny rule on the whole of spawn_agent",
    rules: [{ effect: "deny", tool: "spawn_agent" }],
    reachable: false,
  },
  {
    name: "is not reachable under a deny rule on the verifier's name",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "verifier" }],
    reachable: false,
  },
  {
    name: "stays reachable under a deny rule on the explorer's name",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "explorer" }],
    reachable: true,
  },
  {
    name: "stays reachable under a deny rule on some inputs only",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "input", pattern: "*secret*" }],
    reachable: true,
  },
  {
    name: "is not reachable under a deny rule on the whole of verify_claims, which the header names",
    rules: [{ effect: "deny", tool: "verify_claims" }],
    reachable: false,
  },
  {
    name: "stays reachable under a deny rule on some calls of verify_claims only",
    rules: [{ effect: "deny", tool: "verify_claims", argument: "claims", pattern: "*secret*" }],
    reachable: true,
  },
  {
    name: "stays reachable under a deny rule on the whole of explore_parallel",
    rules: [{ effect: "deny", tool: "explore_parallel" }],
    reachable: true,
  },
];
