// The writer's guard (docs/turn.md, "The writer"): the target its brief names, and the refusal of every call that
// would write anywhere else. The runtime can scope an agent's paths only when it is built (`.filesystem`), and the
// target changes with each brief, so the writer's act refuses the call itself, from its callback. Pure.

import { sameToolName } from "../../../shared/domain/agent-policy/permission.ts";
import { normalisePath } from "../../../shared/domain/dev/call-guard.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import { WRITER_TARGET_FIELD } from "./markers.ts";
import { writerOtherTool, writerOutsideTarget } from "./prompts.ts";
import { WRITER_READ_TOOLS, WRITER_WRITE_TOOLS } from "./writer-charter.ts";

/** A path as the writer's checks compare it: under /workspace when relative, its `.` and `..` resolved. */
function resolved(path: string): string {
  const trimmed = path.trim();
  return normalisePath(trimmed.startsWith("/") ? trimmed : `${WORKSPACE}/${trimmed}`);
}

/**
 * The target a writer's brief names: the path on its one line that opens with WRITER_TARGET_FIELD (backticks around
 * it dropped), resolved; null when no line names one, when the path is blank, or when two lines name one. Pure.
 */
export function writerTargetOf(brief: string): string | null {
  const named = brief.split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith(WRITER_TARGET_FIELD))
    .map((line) => line.slice(WRITER_TARGET_FIELD.length).trim().replace(/^`(.*)`$/, "$1").trim());
  if (named.length !== 1 || named[0] === "") return null;
  return resolved(named[0]);
}

/**
 * Why the writer's call of `tool` on `input` is refused, or null: a read of its charter goes through, a write goes
 * through only on `target` (writerTargetOf's, resolved), and any other tool is refused, whatever the runtime offers.
 * The input is the canonical one the host's callback handed on (llm.ts hostCallbacks), so a path is compared on its
 * virtual spelling. Pure.
 */
export function writerCallRefusal(target: string, tool: string, input: unknown): string | null {
  if (WRITER_READ_TOOLS.some((t) => sameToolName(t, tool))) return null;
  if (!WRITER_WRITE_TOOLS.some((t) => sameToolName(t, tool))) return writerOtherTool(tool, target);
  const args = input !== null && typeof input === "object" && !Array.isArray(input) ? input as Readonly<Record<string, unknown>> : {};
  const path = typeof args.path === "string" ? args.path : "";
  return path.trim() !== "" && resolved(path) === target ? null : writerOutsideTarget(tool, path, target);
}
