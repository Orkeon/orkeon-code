// The writer's guard (docs/turn.md, "The writer"): the target its brief names, and the refusal of every call that
// would write anywhere else. The runtime can scope an agent's paths only when it is built (`.filesystem`), and the
// target changes with each brief, so the writer's act refuses the call itself, from its callback. The comparison is
// lexical: a symbolic link under the project is not followed (docs/permissions.md, "The writer"). Pure.

import { sameToolName } from "../../../shared/domain/agent-policy/permission.ts";
import { ambiguousInputKey } from "../../../shared/domain/agent-policy/tool-input.ts";
import { backupArgumentRefused } from "../../../shared/domain/agent-policy/prompts.ts";
import { normalisePath } from "../../../shared/domain/dev/call-guard.ts";
import type { HostLayout } from "../../../shared/domain/host-layout.ts";
import { IDENTITY_HOST } from "../../../shared/domain/host-layout.ts";
import { toVirtual } from "../../../shared/domain/host-paths.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import { WRITER_TARGET_FIELD } from "./markers.ts";
import { writerAmbiguousArgument, writerOtherTool, writerOutsideTarget } from "./prompts.ts";
import { WRITER_READ_TOOLS, WRITER_WRITE_TOOLS } from "./writer-charter.ts";

/** The argument of a write that names its file. */
const PATH_ARGUMENT = "path";
/** The argument of file_write and edit_file that has the tool write a backup beside the file (EditFileTool, FileWriteTool). */
const BACKUP_ARGUMENT = "create_backup";
/** The folder of a repository's own data: never a writer's target, whatever its case. */
const GIT_SEGMENT = ".git";

/** A path as the writer's checks compare it: in its virtual spelling (ADR 0022), under /workspace when relative, its
 *  `.` and `..` resolved; the target and each call's path go through it alike. */
function resolved(path: string, layout: HostLayout): string {
  const virtual = toVirtual(path.trim(), layout);
  return normalisePath(virtual.startsWith("/") ? virtual : `${WORKSPACE}/${virtual}`);
}

/** Whether a resolved path is a file under /workspace, never the root itself nor a path `..` took out of it. */
const underWorkspace = (path: string): boolean => path.startsWith(`${WORKSPACE}/`);

/** Whether a resolved path runs through a `.git` folder (any case, trailing dots and spaces left out, as NTFS drops
 *  them: `.git.` and `.git ` are the same folder there): a repository's own data, never a target. */
const underGit = (path: string): boolean =>
  path.split("/").some((segment) => segment.toLowerCase().replace(/[. ]+$/, "") === GIT_SEGMENT);

/**
 * The target a writer's brief names: the path on its first non-blank line, which opens with WRITER_TARGET_FIELD
 * (backticks around it dropped), resolved (a host spelling of `layout` read as its virtual path); null when that line
 * is not one, when the path is blank, or when the path, resolved, is not under /workspace or runs through a `.git`
 * folder. A later line that opens with the field (a report quoted in the material) is material, never a second
 * target. Pure.
 */
export function writerTargetOf(brief: string, layout: HostLayout = IDENTITY_HOST): string | null {
  const first = brief.split("\n").map((line) => line.trim()).find((line) => line !== "") ?? "";
  if (!first.startsWith(WRITER_TARGET_FIELD)) return null;
  const named = first.slice(WRITER_TARGET_FIELD.length).trim().replace(/^`(.*)`$/, "$1").trim();
  if (named === "") return null;
  const target = resolved(named, layout);
  return underWorkspace(target) && !underGit(target) ? target : null;
}

/**
 * Why the writer's call of `tool` on `input` is refused, or null: a call whose `path` or `create_backup` is spelled
 * otherwise or twice is refused first, a read included; a read of its charter goes through, a write goes
 * through only on `target` (writerTargetOf's, resolved) with its `path` spelled one way (ambiguousInputKey: the runtime
 * reads `Path` as `path`, the last of the two winning) and no backup asked for (`create_backup` other than false: the
 * tool would write a second file beside the target), and any other tool is refused, whatever the runtime offers.
 * The input is the canonical one the host's callback handed on (llm.ts hostCallbacks), so a path is compared on its
 * virtual spelling. Pure.
 */
export function writerCallRefusal(target: string, tool: string, input: unknown): string | null {
  const args = input !== null && typeof input === "object" && !Array.isArray(input) ? input as Readonly<Record<string, unknown>> : {};
  const twofold = ambiguousInputKey(args, [PATH_ARGUMENT, BACKUP_ARGUMENT]);
  if (twofold !== null) return writerAmbiguousArgument(tool, twofold);
  if (WRITER_READ_TOOLS.some((t) => sameToolName(t, tool))) return null;
  if (!WRITER_WRITE_TOOLS.some((t) => sameToolName(t, tool))) return writerOtherTool(tool, target);
  if (BACKUP_ARGUMENT in args && args[BACKUP_ARGUMENT] !== false) return backupArgumentRefused(tool, BACKUP_ARGUMENT);
  const path = typeof args[PATH_ARGUMENT] === "string" ? args[PATH_ARGUMENT] as string : "";
  return path.trim() !== "" && resolved(path, IDENTITY_HOST) === target ? null : writerOutsideTarget(tool, path, target);
}
