// General functions over a text: folded for a comparison, put on one line, cut where a reader still recognises it.
// Lengths count UTF-16 units, as the checks that read the result do. Pure.

/** Lower case, then canonical decomposition, then no combining mark (LC:85-86): two texts that differ by case and accents fold alike. */
export function foldText(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
}

/** `text` on one line: every run of blanks and line breaks is one space. */
export function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** The first `end` units of `text`, one less when the last of them would open a surrogate pair: a character is never
 *  split. */
export function sliceWhole(text: string, end: number): string {
  const head = text.slice(0, end);
  return /[\uD800-\uDBFF]$/.test(head) ? head.slice(0, -1) : head;
}

/** `text` when it holds at most `max` units, else cut at its last word that fits, with an ellipsis; at `max - 1`
 *  units when no space falls past half of it. */
export function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = sliceWhole(text, max - 1);
  const at = head.lastIndexOf(" ");
  return `${(at > max / 2 ? head.slice(0, at) : head).trimEnd()}…`;
}
