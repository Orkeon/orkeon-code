// The shared memory's folder and settings, pure: the three config keys, what a memory.dir
// value may be, the paths of the folder's layout and the name of its RAG collection.
// Nothing here reads a file or a setting; application/shared-memory/memory-settings.ts does.

import { normalizeWorkDir } from "../dev/work-folder.ts";
import { OPERATIONS_TOOL, PATH_WRITE_TOOLS, UNSCOPED_WRITE_TOOLS } from "../agent-policy/rule-sets.ts";
import { sameToolName, shellCommandForms } from "../agent-policy/permission.ts";
import type { PermissionRule } from "../agent-policy/permission.ts";
import { normalisePath } from "../dev/call-guard.ts";
import { ambiguousInputKey } from "../agent-policy/tool-input.ts";
import { ambiguousArgument } from "../agent-policy/prompts.ts";
import { MAX_TOPIC_CHARS, MEMORY_DIR, TOPIC_PATTERN } from "./refused.ts";
import type { EntryType } from "./entry.ts";
import { WORKSPACE } from "../vfs.ts";
import {
  AN_EMPTY_FOLDER, notAMemoryFolder, notAProjectName, theAgentMemoryFolder, theShellCommand, withTheGlob,
  writesUnderMemory,
} from "./messages.ts";

export const MEMORY_DIR_CONFIG_KEY = "memory.dir";
export const MEMORY_PROJECT_CONFIG_KEY = "memory.project";
export const MEMORY_AUTO_ADMIT_CONFIG_KEY = "memory.autoAdmitAudited";
export const DEFAULT_MEMORY_DIR = MEMORY_DIR;
/** The runtime's agent memory (Orkeon:Scripting:AgentMemory:RootDirectory, default /workspace/.orkeon/agent-memory):
 *  per agent, per run of the host, and never the shared memory's folder. */
export const AGENT_MEMORY_DIR = ".orkeon/agent-memory";

const within = (inner: string, outer: string): boolean => inner === outer || inner.startsWith(`${outer}/`);

/** The memory.dir value normalised (no leading ./, no trailing /), or why it cannot be the memory folder. */
export function checkMemoryDir(raw: string): { ok: true; dir: string } | { ok: false; reason: string } {
  const check = normalizeWorkDir(raw);
  if (!check.ok) return { ok: false, reason: check.reason };
  if (check.folder === "") return { ok: false, reason: AN_EMPTY_FOLDER };
  // normalizeWorkDir compares the first segment as written; a case-insensitive file system (macOS, Windows)
  // reads `.Claude/` as the harness's folder.
  const first = check.folder.split("/")[0].toLowerCase();
  if (first === ".claude" || first === ".git") return { ok: false, reason: "under .claude/ or .git/" };
  if (within(check.folder, AGENT_MEMORY_DIR) || within(AGENT_MEMORY_DIR, check.folder)) {
    return { ok: false, reason: theAgentMemoryFolder(AGENT_MEMORY_DIR) };
  }
  return { ok: true, dir: check.folder };
}

/** For CONFIG_KEYS.problem: undefined when valid, else the reason. */
export function memoryDirProblem(value: string): string | undefined {
  const check = checkMemoryDir(value);
  return check.ok ? undefined : notAMemoryFolder(value, check.reason);
}

/** For CONFIG_KEYS.problem: a project name is a kebab-case name, as the entries' ids start with it. */
export function memoryProjectProblem(value: string): string | undefined {
  return TOPIC_PATTERN.test(value) ? undefined : notAProjectName(MAX_TOPIC_CHARS);
}

/** The RAG collection of a project's memory (one per project). */
export function memoryCollection(project: string): string {
  return `memory-${project}`;
}

export interface MemoryLayout {
  /** The folder, as the file tools name it: /workspace/<memory.dir>. */
  root: string;
  candidates: string;
  candidatesList: string;
  entries: string;
  refused: string;
  index: string;
  golden: string;
  /** The glob the index ingests: every admitted or superseded entry. */
  entriesGlob: string;
}

/** The paths of the folder's layout (temp/05 § 1.2); `dir` relative to the project, as checkMemoryDir returns it. */
export function memoryLayout(dir: string): MemoryLayout {
  const root = `${WORKSPACE}/${dir}`;
  return {
    root,
    candidates: `${root}/candidates`,
    candidatesList: `${root}/candidates/CANDIDATES.md`,
    entries: `${root}/entries`,
    refused: `${root}/refused.md`,
    index: `${root}/INDEX.md`,
    golden: `${root}/eval/golden.yaml`,
    entriesGlob: `${root}/entries/**/*.md`,
  };
}

/** The two folders no tool of the model writes in. */
const MEMORY_LEAVES = ["candidates", "entries"] as const;

/**
 * The deny rules every sync of the session's gate adds, whatever the mode (a deny holds in bypassPermissions too):
 * no tool of the model writes a candidate or an entry. A candidate comes from memory_push or Orkeon Code's own
 * harvests, an entry from /memory-admit, both Orkeon Code's code, which the gate does not see; so a forged
 * `status: admitted` file or an `audit:` source the model wrote itself never reaches the memory. The gate matches
 * the raw text, so each pattern lets any text stand between the folder's segments (`./`, `//`, `src/../`) and
 * before them after a `/` (`/workspace/`, `../workspace/`): two rules per tool of PATH_WRITE_TOOLS and folder, and
 * one shell_command rule per folder, which refuses a command naming the folder as written (`.orkeon/memory/entries`);
 * a glob cannot bound a path segment, so a looser one would refuse `shared-memory/candidates.ts`. The gate compares case
 * and cannot read the paths of edit_batch and structural_rewrite: memoryWriteRefusal, run by the callbacks of the
 * main loop and of the dev crews, checks those.
 */
export function memoryWriteRules(dir: string): PermissionRule[] {
  const segments = dir.split("/").join("/*");
  const folders = MEMORY_LEAVES.map((leaf) => `${segments}/*${leaf}`);
  const paths = PATH_WRITE_TOOLS.flatMap((tool) => folders.flatMap((folder) =>
    [`${folder}/*`, `*/${folder}/*`].map((pattern): PermissionRule => ({ effect: "deny", tool, argument: "path", pattern }))));
  const shell = MEMORY_LEAVES.map((leaf): PermissionRule =>
    ({ effect: "deny", tool: "shell_command", argument: "command", pattern: `*${dir}/${leaf}*` }));
  return [...paths, ...shell];
}

/** A path as the host resolves it, in lower case: a case-insensitive file system (a project mounted from macOS or
 *  Windows) reads `.Orkeon/Memory/Entries` as the folder, so the check never counts on the case. */
function resolvedLower(path: string): string {
  const resolved = normalisePath(path.startsWith("/") ? path : `${WORKSPACE}/${path}`);
  return resolved.toLowerCase();
}

const inside = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

const escapeRegExp = (text: string): string => text.replace(/[.*+?^$|()[\]{}\\]/g, "\\$&");

/** The text of a glob up to its first wildcard. */
const literalHead = (glob: string): string => {
  const at = glob.search(/[*?[{]/);
  return at < 0 ? glob : glob.slice(0, at);
};

/**
 * Why a call of the model would write under the memory's candidates or entries, or null: what the gate's rules
 * (memoryWriteRules) cannot see - a path in another letter case, each operation of an edit_batch, the paths and the
 * glob of a structural_rewrite that writes (never its dry run: its default), a shell command naming the folder's
 * segments then a leaf, each a whole segment, in any case and through any steps (`cd .orkeon/memory && … > entries/x`,
 * `.orkeon//memory/entries`); a glob standing for a segment (`mem*` for `memory`) is not read. A key the runtime would
 * read as one of those arguments though spelled otherwise (`Path`, `path` beside `PATH`) is refused, since it reads
 * the last of them (ambiguousInputKey). Pure; the
 * callbacks of the main loop and of the dev crews deny with it.
 */
export function memoryWriteRefusal(dir: string, tool: string, input: unknown): string | null {
  const args = input !== null && typeof input === "object" && !Array.isArray(input) ? input as Readonly<Record<string, unknown>> : {};
  const folders = MEMORY_LEAVES.map((leaf) => resolvedLower(`${dir}/${leaf}`));
  const said = (what: string): string => writesUnderMemory(what, dir);
  const under = (path: unknown): boolean => typeof path === "string" && path.trim() !== ""
    && folders.some((f) => inside(resolvedLower(path.trim()), f));
  // The arguments read below, as the runtime would read them: a key it would take for one of them is refused.
  const ambiguous = (names: readonly string[]): string | null => {
    const key = ambiguousInputKey(args, names);
    return key === null ? null : ambiguousArgument(tool, key);
  };
  if (PATH_WRITE_TOOLS.some((t) => sameToolName(t, tool))) {
    return ambiguous(["path"]) ?? (under(args.path) ? said(`${tool} on '${String(args.path)}'`) : null);
  }
  if (sameToolName(tool, OPERATIONS_TOOL)) {
    const top = ambiguous(["operations"]);
    if (top !== null) return top;
    const ops = Array.isArray(args.operations) ? args.operations : [];
    const twofold = ops.find((op) => op !== null && typeof op === "object" && !Array.isArray(op)
      && ambiguousInputKey(op as Readonly<Record<string, unknown>>, ["path"]) !== null);
    if (twofold !== undefined) return ambiguousArgument(tool, String(ambiguousInputKey(twofold as Readonly<Record<string, unknown>>, ["path"])));
    const at = ops.findIndex((op) => op !== null && typeof op === "object" && under((op as { path?: unknown }).path));
    return at < 0 ? null : said(`edit_batch operation ${at + 1} on '${String((ops[at] as { path: unknown }).path)}'`);
  }
  if (UNSCOPED_WRITE_TOOLS.some((t) => sameToolName(t, tool))) {
    const twofold = ambiguous(["dry_run", "paths", "glob"]);
    if (twofold !== null) return twofold;
    if (args.dry_run !== false) return null;
    const given = Array.isArray(args.paths) ? args.paths.filter((p): p is string => typeof p === "string" && p.trim() !== "") : [];
    const bases = given.length > 0 ? given : [WORKSPACE];
    const glob = typeof args.glob === "string" && args.glob.trim() !== "" ? args.glob.trim() : null;
    for (const base of bases) {
      const resolved = resolvedLower(base.trim());
      if (folders.some((f) => inside(resolved, f))) return said(`${tool} on '${base}'`);
      // A folder above the memory's: the whole tree is rewritten, unless the glob's literal head leaves the folder out.
      if (!folders.some((f) => f.startsWith(`${resolved}/`))) continue;
      const head = glob === null ? `${resolved}/` : resolvedLower(`${resolved}/${literalHead(glob)}`) + (literalHead(glob).endsWith("/") ? "/" : "");
      if (folders.some((f) => `${f}/`.startsWith(head) || head.startsWith(`${f}/`))) {
        return said(`${tool} on '${base}'${glob === null ? "" : withTheGlob(glob)}`);
      }
    }
    return null;
  }
  const shellTwofold = sameToolName(tool, "shell_command") ? ambiguous(["command"]) : null;
  if (shellTwofold !== null) return shellTwofold;
  if (sameToolName(tool, "shell_command") && typeof args.command === "string") {
    const steps = [...dir.toLowerCase().split("/").filter((s) => s !== "")];
    // Each step a whole path segment: bounded by anything but a name's characters (`/`, a blank, a quote, `;`).
    const segment = (word: string): RegExp =>
      new RegExp(`(?<![a-z0-9._-])${escapeRegExp(word)}(?![a-z0-9._-])`, "g");
    const reaches = (text: string, leaf: string): boolean => {
      let at = 0;
      for (const word of [...steps, leaf]) {
        const pattern = segment(word);
        pattern.lastIndex = at;
        const found = pattern.exec(text);
        if (found === null) return false;
        at = found.index + word.length;
      }
      return true;
    };
    const hit = shellCommandForms(args.command).some((form) => MEMORY_LEAVES.some((leaf) => reaches(form.toLowerCase(), leaf)));
    return hit ? said(theShellCommand(args.command)) : null;
  }
  return null;
}

export const candidatePath = (layout: MemoryLayout, id: string): string => `${layout.candidates}/${id}.md`;
export const entryPath = (layout: MemoryLayout, type: EntryType, id: string): string =>
  `${layout.entries}/${type}/${id}.md`;
