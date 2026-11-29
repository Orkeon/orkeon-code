// The explorer's report (docs/turn.md, "The explorer"): the `path:line` citations it carries, and whether it carries
// none. Pure: the shape comes from markers.ts, the one the explorer's prompt names.

import { CITATION_EXAMPLE, CITATION_PATTERN } from "./markers.ts";

/** The citations of `text`, each once, in the order they first appear, as `path` then its place (`:42`, `#L42`). */
export function reportCitations(text: string): string[] {
  const pattern = new RegExp(CITATION_PATTERN.source, "g");
  const found: string[] = [];
  for (let m = pattern.exec(text); m !== null; m = pattern.exec(text)) found.push(`${m[2]}${m[3]}`);
  return [...new Set(found)];
}

/** Whether `text`, a report, cites no `path:line`: it is then a lead, not a sourced finding. The example the explorer's
 *  prompt shows does not count, a report echoing it cites nothing. */
export function isUnsourced(text: string): boolean {
  return reportCitations(text).every((c) => c === CITATION_EXAMPLE);
}
