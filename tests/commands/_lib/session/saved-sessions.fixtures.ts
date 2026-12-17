// The sessions searched, and what is expected of the searches, the headings and the ages.
import { savedFile } from "../../../support/fixtures/saved-sessions.ts";

/** Three sessions: a titled one, an untitled one in French, and one whose id starts with digits. */
export const SEARCHED = {
  "20261021T080000Z-77aa.json": savedFile(null, [["user", "review the parser"]]),
  "20261022T080000Z-bcd1.json": savedFile(null, [["user", "numéros des témoins"], ["assistant", "Parser lu."], ["user", "corrige le Tableau"]]),
  "20261023T080000Z-abc1.json": savedFile("Parser rewrite", [["user", "go"]]),
};

/** SEARCHED's files, newest first. */
export const SEARCHED_NAMES = Object.keys(SEARCHED).sort().reverse();

/** The choices over SEARCHED, and the ids they find. */
export const FIND_CASES: readonly { name: string; choice: string; ids: string[] }[] = [
  { name: "the number of the newest", choice: "1", ids: ["abc1"] },
  { name: "the number of the oldest", choice: "3", ids: ["77aa"] },
  { name: "a number past the list, read as the start of an id", choice: "77", ids: ["77aa"] },
  { name: "the start of an id", choice: "bc", ids: ["bcd1"] },
  { name: "a word of a title or of a request, case aside", choice: "PARSER", ids: ["abc1", "77aa"] },
  { name: "a word typed without its accent", choice: "numeros", ids: ["bcd1"] },
  { name: "words of two requests, in any order", choice: "tableau temoins", ids: ["bcd1"] },
  { name: "nothing for a word only an answer holds", choice: "lu.", ids: [] },
  { name: "nothing for words no session holds together", choice: "parser temoins", ids: [] },
];

/** The messages of a session, and the heading it gets without a title. */
export const HEADING_CASES: readonly { name: string; messages: readonly (readonly [string, string])[]; heading: string }[] = [
  { name: "the first request, on one line", messages: [["user", "fix\n  the parser"], ["user", "more"]], heading: "fix the parser" },
  { name: "the first request past a shell note and the harness's messages",
    messages: [["note", "[Operator shell: x]"], ["user", "[turn-context]\ndate"], ["user", "[compacted] Summary"], ["user", "go on"]], heading: "go on" },
  { name: "a placeholder when nothing was asked", messages: [["note", "ls"]], heading: "(no request)" },
];

/** Instants before 2026-10-24T10:00:00Z, the clock's, and how they read. */
export const AGE_CASES: readonly { at: string; age: string }[] = [
  { at: "2026-10-24T09:59:30Z", age: "just now" },
  { at: "2026-10-24T09:55:00Z", age: "5 min ago" },
  { at: "2026-10-24T07:10:00Z", age: "2 h ago" },
  { at: "2026-10-23T08:00:00Z", age: "1 day ago" },
  { at: "2026-10-20T08:00:00Z", age: "4 days ago" },
  { at: "2026-08-01T08:00:00Z", age: "2026-08-01" },
];
