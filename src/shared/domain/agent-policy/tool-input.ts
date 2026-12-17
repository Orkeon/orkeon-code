// How the runtime reads the keys of a tool's input, for the guards that read one argument of it (the writer's `path`,
// the shared memory's paths and command). The runtime snake-cases a camelCase or PascalCase key, then matches the
// tool's arguments without regard to case, the last of two keys that meet winning: `{"path": "a", "Path": "b"}`
// writes `b`. A guard that reads `args.path` alone would judge `a`. Pure. Since Orkeon #506 the host's gate folds a
// session rule's argument the same way (`{"Agent": "writer"}` meets `deny spawn_agent agent=writer`), and a key named
// twice meets a deny rule only, never an allow, which leaves the call to the mode: the gate covers the session's rules.
// ruledInputKey stays stricter: it refuses such a key outright, before the gate, whatever the rule's effect and the
// mode, and also over the arguments our own checks read by name (the path lists' arguments, a spawn's agent and input
// for the turn's child guards). Our folding (foldedInputKey: case, `_` and `-` dropped) is looser than the gate's
// (gateFoldedKey: snake_case, case aside): on a tool whose arguments are not known here, a key the first folds like a
// rule's argument and the gate reads otherwise (`filepath` under a rule on `file_path`) is refused as one it misses.

import { ACT_TOOLS, declaredArgument, foldedInputKey, gateFoldedKey, sameToolName } from "./permission.ts";
import type { PermissionRule } from "./permission.ts";

/** The arguments of an act tool (spawn_agent) the runtime reads without regard to case: its agent and its input. */
const ACT_ARGUMENTS: readonly string[] = ["agent", "input"];

/**
 * The first key of `input` the runtime could read otherwise than a guard reading its keys as spelled: a key that folds
 * like another key of the input, or a key spelled otherwise than one of `names` that folds like it (`Path` for
 * `path`). Null when every key reads one way. Pure.
 */
export function ambiguousInputKey(input: Readonly<Record<string, unknown>>, names: readonly string[]): string | null {
  const seen = new Set<string>();
  for (const key of Object.keys(input)) {
    const folded = foldedInputKey(key);
    if (seen.has(folded)) return key;
    seen.add(folded);
    if (names.some((name) => name !== key && foldedInputKey(name) === folded)) return key;
  }
  return null;
}

/**
 * The first key of a call of `tool` on `input` spelled otherwise than the tool names it, or twice (ambiguousInputKey),
 * over the arguments the session's `rules` read for that tool, always over an act tool's agent and input, and over the
 * arguments `also` names (the path arguments the host's path lists read). The gate folds a rule's argument too (Orkeon
 * #506), but lets a doubled key under an allow rule fall to the mode: refusing it here holds whatever the mode, and
 * covers the checks of our own that read an argument by name. A rule's argument is read as the gate folds it: it
 * names the spelling the tool declares (declaredArgument: `Agent` stands for `agent`). On a tool whose arguments are
 * not known here the tool's spelling is not known either, and the conservative reading is the gate's own: a key the
 * gate reads as the rule's argument (gateFoldedKey: `file_path` under a rule on `filePath`) passes, whatever the tool
 * declares; a key that folds like it while the gate reads it as another argument (`filepath`, `file-path` under a rule
 * on `file_path`) is refused, as one the rule would miss; two keys that fold alike are refused too. Null when every
 * key reads one way, or when neither a rule nor `also` names an argument of a tool that is not an act tool. Pure.
 */
export function ruledInputKey(
  rules: readonly PermissionRule[], tool: string, input: unknown, also: readonly string[] = [],
): string | null {
  const ruled = rules.flatMap((r) => (r.argument !== undefined && sameToolName(r.tool, tool) ? [r.argument] : []));
  const declared = ruled.flatMap((argument) => declaredArgument(tool, argument) ?? []);
  const undeclared = ruled.filter((argument) => declaredArgument(tool, argument) === undefined);
  const names = [...also, ...(ACT_TOOLS.some((t) => sameToolName(t, tool)) ? ACT_ARGUMENTS : []), ...declared];
  if ((names.length === 0 && ruled.length === 0) || input === null || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const keys = input as Readonly<Record<string, unknown>>;
  return ambiguousInputKey(keys, names) ?? missedSpelling(keys, undeclared);
}

/** The first key of `input` that folds like one of `undeclared` (rules' arguments on a tool whose arguments are not
 *  known here) while the gate reads it as another argument; null when there is none. */
function missedSpelling(input: Readonly<Record<string, unknown>>, undeclared: readonly string[]): string | null {
  for (const key of Object.keys(input)) {
    const missed = undeclared.some((argument) =>
      foldedInputKey(argument) === foldedInputKey(key) && gateFoldedKey(argument) !== gateFoldedKey(key));
    if (missed) return key;
  }
  return null;
}

function plainText(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function joinPath(base: string | undefined, tail: string): string {
  if (base === undefined) return tail;
  const head = base.endsWith("/") ? base.slice(0, -1) : base;
  return tail.startsWith("/") ? tail : `${head}/${tail}`;
}

/** The paths a folder reader reaches beyond its `path`: glob's pattern under it, grep's glob under it (or the
 *  whole folder), count_pattern's and directory_search's whole folder. */
export function reachedPaths(tool: string, input: Readonly<Record<string, unknown>>): string[] {
  const base = plainText(input.path);
  if (tool === "glob") {
    const pattern = plainText(input.pattern);
    return pattern === undefined ? [] : [joinPath(base, pattern)];
  }
  if (tool === "grep") return [joinPath(base, plainText(input.glob) ?? "**")];
  if (tool === "count_pattern" || tool === "directory_search") return [joinPath(base, "**")];
  return [];
}
