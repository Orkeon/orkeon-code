// The checks on a text every family makes: what it mentions, what it leaves out, the order of two parts, a line's
// start. Shared by the assertions files beside the tests, which keep the checks of their own module.
import { ok } from "node:assert";

/** `text` holds every one of `parts`. */
export function assertMentions(text: string, parts: readonly string[]): void {
  for (const part of parts) ok(text.includes(part), `the text lacks ${JSON.stringify(part)}:\n${text}`);
}

/** `text` holds none of `parts`. */
export function assertOmits(text: string, parts: readonly string[]): void {
  for (const part of parts) ok(!text.includes(part), `the text holds ${JSON.stringify(part)}:\n${text}`);
}

/** `first` comes before `second` in `text`, both present. */
export function assertBefore(text: string, first: string, second: string): void {
  const at = text.indexOf(first);
  ok(at >= 0, `the text lacks ${JSON.stringify(first)}:\n${text}`);
  ok(text.includes(second), `the text lacks ${JSON.stringify(second)}:\n${text}`);
  ok(at < text.indexOf(second), `${JSON.stringify(first)} does not come before ${JSON.stringify(second)}:\n${text}`);
}

/** One of `lines` starts with `prefix`. */
export function assertLineStarting(lines: readonly string[], prefix: string): void {
  ok(lines.some((l) => l.startsWith(prefix)), `no line starting with ${JSON.stringify(prefix)}:\n${lines.join("\n")}`);
}

/** At least `min` texts, each holding `part`. */
export function assertEachMentions(texts: readonly string[], part: string, min: number): void {
  ok(texts.length >= min, `${texts.length} texts, ${min} expected at least`);
  for (const text of texts) ok(text.includes(part), `the text lacks ${JSON.stringify(part)}:\n${text}`);
}

/** One line of `text` (a text cut at its line breaks, or its lines already) is `line`, whole. */
export function assertHasLine(text: string | readonly string[], line: string): void {
  const lines = typeof text === "string" ? text.split("\n") : text;
  ok(lines.includes(line), `no line is ${JSON.stringify(line)}:\n${lines.join("\n")}`);
}
