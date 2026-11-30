// The modes and session rules writerReachable judges, and whether a spawn of the writer gets through: a spawn of an
// agent that is not read-only is an edit, refused in plan and dontAsk, and a deny rule that matches it refuses it.
import type { PermissionRule } from "../../../../src/shared/domain/agent-policy/permission.ts";

export interface WriterReachableCase {
  name: string;
  mode: string;
  rules: readonly PermissionRule[];
  reachable: boolean;
}

export const WRITER_REACHABLE_CASES: readonly WriterReachableCase[] = [
  { name: "is reachable in default under no rule", mode: "default", rules: [], reachable: true },
  { name: "is reachable in acceptEdits under no rule", mode: "acceptEdits", rules: [], reachable: true },
  { name: "is reachable in bypassPermissions under no rule", mode: "bypassPermissions", rules: [], reachable: true },
  { name: "is not reachable in plan, which spawns no agent that writes", mode: "plan", rules: [], reachable: false },
  {
    name: "is not reachable in plan even under an allow rule on spawn_agent",
    mode: "plan",
    rules: [{ effect: "allow", tool: "spawn_agent" }],
    reachable: false,
  },
  { name: "is not reachable in dontAsk, which writes nothing", mode: "dontAsk", rules: [], reachable: false },
  {
    name: "is not reachable under a deny rule on the whole of spawn_agent",
    mode: "default",
    rules: [{ effect: "deny", tool: "spawn_agent" }],
    reachable: false,
  },
  {
    name: "is not reachable under a deny rule on the writer's name",
    mode: "acceptEdits",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "writer" }],
    reachable: false,
  },
  {
    name: "stays reachable under a deny rule on the explorer's name",
    mode: "default",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "agent", pattern: "explorer" }],
    reachable: true,
  },
  {
    name: "stays reachable under a deny rule on some briefs only",
    mode: "default",
    rules: [{ effect: "deny", tool: "spawn_agent", argument: "input", pattern: "*secret*" }],
    reachable: true,
  },
  {
    name: "is not reachable when deny rules take both of its writes",
    mode: "default",
    rules: [{ effect: "deny", tool: "file_write" }, { effect: "deny", tool: "edit_file" }],
    reachable: false,
  },
  {
    name: "stays reachable when a deny rule takes one of its writes only",
    mode: "default",
    rules: [{ effect: "deny", tool: "edit_file" }],
    reachable: true,
  },
];
