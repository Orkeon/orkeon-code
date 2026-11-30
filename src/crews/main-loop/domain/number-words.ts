// The word of a count, for the static header, which holds no digit (docs/turn.md, "Its tools"): a budget the header
// states is written from its constant through here, so a change of the constant changes the header. Pure.

import { NUMBER_WORDS } from "./prompts.ts";

/** The word of `n`, from zero to twelve; any other count throws, so a budget past the words fails its header test
 *  instead of reaching the model as a digit. */
export function numberWord(n: number): string {
  const word = Number.isInteger(n) ? NUMBER_WORDS[n] : undefined;
  if (word === undefined) throw new RangeError(String(n));
  return word;
}
