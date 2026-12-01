// A name the model worded longer than its limit, cut where a reader still recognises it rather than refusing the
// answer: a language that words a behaviour longer than English would fail a whole dev step on a few characters.
// Lengths count UTF-16 units, as the checks that read the result do. Pure.

/** `text` when it holds at most `max` units, else cut at its last word that fits, with an ellipsis; at `max - 1`
 *  units when no space falls past half of it. */
export function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  let head = text.slice(0, max - 1);
  if (/[\uD800-\uDBFF]$/.test(head)) head = head.slice(0, -1);
  const at = head.lastIndexOf(" ");
  return `${(at > max / 2 ? head.slice(0, at) : head).trimEnd()}…`;
}

/** `name` when it holds at most `max` units, else cut before its last `_` or space that leaves at most `max` units
 *  and more than half of them, without an ellipsis: an identifier stays an identifier, a sentence a sentence.
 *  Undefined when no such break exists (a camel-case identifier): no cut keeps it valid. */
export function cutAtBreak(name: string, max: number): string | undefined {
  if (name.length <= max) return name;
  const head = name.slice(0, max + 1);
  const at = Math.max(head.lastIndexOf("_"), head.lastIndexOf(" "));
  const cut = at < 0 ? "" : head.slice(0, at).replace(/[_ ]+$/, "");
  return cut.length > max / 2 ? cut : undefined;
}
