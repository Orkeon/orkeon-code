// The sessions explorerReachable judges: a mode and its rules, and whether a spawn of the explorer gets through. The
// mode is the session's, said for the case's name: only the rules decide.
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";

export interface ReachableCase {
  name: string;
  mode: string;
  rules: readonly PermissionRule[];
  reachable: boolean;
}

export const REACHABLE_CASES: readonly ReachableCase[] = [
  { name: "is reachable in default without a question, a spawn of it being a read", mode: "default", rules: [], reachable: true },
  { name: "is reachable in acceptEdits", mode: "acceptEdits", rules: [], reachable: true },
  { name: "is reachable in bypassPermissions", mode: "bypassPermissions", rules: [], reachable: true },
  { name: "is reachable in plan, which lets a spawn of a read-only agent through", mode: "plan", rules: [], reachable: true },
  { name: "is reachable in dontAsk without an allow rule", mode: "dontAsk", rules: [], reachable: true },
  {
    name: "is reachable in plan under an allow rule, which plan's gate never reads",
    mode: "plan",
    rules: [{ effect: "allow", tool: "spawn_agent" }],
    reachable: true,
  },
  {
    name: "is not reachable in default under a deny rule on spawn_agent",
    mode: "default",
    rules: [{ effect: "deny", tool: "spawn_agent" }],
    reachable: false,
  },
  {
    name: "is not reachable in plan under a deny rule on spawn_agent",
    mode: "plan",
    rules: [{ effect: "deny", tool: "spawn_agent" }],
    reachable: false,
  },
  {
    name: "is not reachable in dontAsk under a deny rule on the explorer's name, an allow rule beside it",
    mode: "dontAsk",
    rules: [{ effect: "allow", tool: "spawn_agent" }, { effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "explorer" }],
    reachable: false,
  },
  {
    name: "is not reachable in bypassPermissions under a deny rule on the explorer's name",
    mode: "bypassPermissions",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "expl*" }],
    reachable: false,
  },
  {
    name: "stays reachable in default under a deny rule on some briefs only",
    mode: "default",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "input", pattern: "*secret*" }],
    reachable: true,
  },
  {
    name: "stays reachable in plan under a deny rule on another agent's name",
    mode: "plan",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "coder" }],
    reachable: true,
  },
  {
    name: "stays reachable in default under a deny rule on file_write",
    mode: "default",
    rules: [{ effect: "deny", tool: "file_write" }],
    reachable: true,
  },
];
