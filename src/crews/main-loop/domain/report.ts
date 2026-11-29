// The explorer's report (docs/turn.md, "The explorer"): the `path:line` citations it carries, and whether it carries
// none. Pure: the shape comes from markers.ts, the one the explorer's prompt names.

import { CITATION_PATTERN } from "./markers.ts";

/** The citations of `text`, each once, in the order they first appear. */
export function reportCitations(text: string): string[] {
  const found = text.match(new RegExp(CITATION_PATTERN.source, "g")) ?? [];
  return [...new Set(found)];
}

/** Whether `text`, a report, cites no `path:line`: it is then a lead, not a sourced finding. */
export function isUnsourced(text: string): boolean {
  return reportCitations(text).length === 0;
}
