// How the runtime reads the keys of a tool's input, for the guards that read one argument of it (the writer's `path`,
// the shared memory's paths and command). The runtime snake-cases a camelCase or PascalCase key, then matches the
// tool's arguments without regard to case, the last of two keys that meet winning: `{"path": "a", "Path": "b"}`
// writes `b`. A guard that reads `args.path` alone would judge `a`. Pure. Since Orkeon #506 the host's gate folds a
// session rule's argument the same way (`{"Agent": "writer"}` meets `deny spawn_agent agent=writer`), and a key named
// twice meets a deny rule only, never an allow, which leaves the call to the mode: the gate covers the session's rules.
// ruledInputKey stays stricter: it refuses such a key outright, before the gate, whatever the rule's effect and the
// mode, and also over the arguments our own checks read by name (the path lists' arguments, a spawn's agent and input
// for the turn's child guards).

import { ACT_TOOLS, sameToolName } from "./permission.ts";
import type { PermissionRule } from "./permission.ts";

/** The arguments of an act tool (spawn_agent) the runtime reads without regard to case: its agent and its input. */
const ACT_ARGUMENTS: readonly string[] = ["agent", "input"];

/** A key folded as far as the runtime could read two keys as one: its case, `_` and `-` dropped. Looser than the
 *  runtime's own matching, so a key it reads as an argument always folds to that argument's fold. */
function foldedInputKey(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, "");
}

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
 * covers the checks of our own that read an argument by name. Null when every key reads one way, or when neither a rule
 * nor `also` names an argument of a tool that is not an act tool. Pure.
 */
export function ruledInputKey(
  rules: readonly PermissionRule[], tool: string, input: unknown, also: readonly string[] = [],
): string | null {
  const names = [
    ...also,
    ...(ACT_TOOLS.some((t) => sameToolName(t, tool)) ? ACT_ARGUMENTS : []),
    ...rules.flatMap((r) => (r.argument !== undefined && sameToolName(r.tool, tool) ? [r.argument] : [])),
  ];
  if (names.length === 0 || input === null || typeof input !== "object" || Array.isArray(input)) return null;
  return ambiguousInputKey(input as Readonly<Record<string, unknown>>, names);
}
