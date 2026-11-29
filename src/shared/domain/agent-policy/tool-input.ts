// How the runtime reads the keys of a tool's input, for the guards that read one argument of it (the writer's `path`,
// the shared memory's paths and command). The runtime snake-cases a camelCase or PascalCase key, then matches the
// tool's arguments without regard to case, the last of two keys that meet winning: `{"path": "a", "Path": "b"}`
// writes `b`. A guard that reads `args.path` alone would judge `a`. Pure.

/** A key folded as far as the runtime could read two keys as one: its case, `_` and `-` dropped. Looser than the
 *  runtime's own matching, so a key it reads as an argument always folds to that argument's fold. */
export function foldedInputKey(key: string): string {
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
