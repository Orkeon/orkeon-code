// The sessions searched, and what is expected of the searches and the ages.
import { savedSession } from "../../../support/fixtures/saved-sessions.ts";

/** Sessions, newest first: a titled one, an untitled one in French, one whose id starts with digits, and two whose id
 *  and words share a text. */
export const SEARCHED = [
  savedSession("abc1", "2026-10-23T08:00:00Z", "Parser rewrite", [["user", "go"]]),
  savedSession("bcd1", "2026-10-22T08:00:00Z", "", [["user", "numéros des témoins"], ["assistant", "Parser lu."], ["user", "corrige le Tableau 404"]]),
  savedSession("77aa", "2026-10-21T08:00:00Z", "", [["user", "review the parser"]]),
  savedSession("deadbeef01", "2026-10-20T08:00:00Z", "", [["user", "read abc"]]),
  savedSession("ffff", "2026-10-19T08:00:00Z", "", [["user", "why deadbeef?"]]),
];

/** The choices over SEARCHED, and the ids they find. */
export const FIND_CASES: readonly { name: string; choice: string; ids: string[] }[] = [
  { name: "the number of the newest", choice: "1", ids: ["abc1"] },
  { name: "the number of the oldest", choice: "5", ids: ["ffff"] },
  { name: "a number past the list, read as the start of an id", choice: "77", ids: ["77aa"] },
  { name: "nothing for digits only a request holds", choice: "404", ids: [] },
  { name: "nothing for zero", choice: "0", ids: [] },
  { name: "the start of an id", choice: "bcd", ids: ["bcd1"] },
  { name: "the short start of an id and a request that holds it", choice: "abc", ids: ["abc1", "deadbeef01"] },
  { name: "seven characters of an id and a request that holds them", choice: "deadbee", ids: ["deadbeef01", "ffff"] },
  { name: "eight characters of an id alone, whatever holds them", choice: "DEADBEEF", ids: ["deadbeef01"] },
  { name: "words of eight characters or more that start no id", choice: "parser rewrite", ids: ["abc1"] },
  { name: "a word of a title or of a request, case aside", choice: "PARSER", ids: ["abc1", "77aa"] },
  { name: "a word typed without its accent", choice: "numeros", ids: ["bcd1"] },
  { name: "words of two requests, in any order", choice: "tableau temoins", ids: ["bcd1"] },
  { name: "nothing for a word only an answer holds", choice: "lu.", ids: [] },
  { name: "nothing for words no session holds together", choice: "parser temoins", ids: [] },
];

/** Instants before 2026-10-24T10:00:00Z, the clock's, and how they read. */
export const AGE_CASES: readonly { at: string; age: string }[] = [
  { at: "2026-10-24T10:00:30Z", age: "just now" },
  { at: "2026-10-24T09:59:30Z", age: "just now" },
  { at: "2026-10-24T09:59:00Z", age: "1 min ago" },
  { at: "2026-10-24T09:55:00Z", age: "5 min ago" },
  { at: "2026-10-24T09:00:00Z", age: "1 h ago" },
  { at: "2026-10-24T07:10:00Z", age: "2 h ago" },
  { at: "2026-10-23T10:00:00Z", age: "1 day ago" },
  { at: "2026-10-20T08:00:00Z", age: "4 days ago" },
  { at: "2026-09-24T10:00:00Z", age: "30 days ago" },
  { at: "2026-09-23T10:00:00Z", age: "2026-09-23" },
];
