// The names of saved files, the conversations described and searched, and the versions of one session.
import { COMPACTED_HEADER, PLAN_REQUEST_OPENING } from "../../../src/shared/domain/markers.ts";
import { SNIP_NOTICE, SUMMARY_PROMPT } from "../../../src/shared/domain/prompts.ts";
import type { SessionOutline } from "../../../src/shared/domain/saved-session.ts";
import type { SessionMsg } from "../../../src/shared/domain/types.ts";

/** Messages from [role, content] pairs. */
const msgs = (pairs: readonly (readonly [string, string])[]): SessionMsg[] => pairs.map(([role, content]) => ({ role, content }));

export const NAME_CASES: readonly { name: string; file: string; saved: { id: string; savedAt: Date } | null }[] = [
  { name: "reads the instant and the id", file: "20261024T093005Z-ab12.json", saved: { id: "ab12", savedAt: new Date("2026-10-24T09:30:05Z") } },
  { name: "keeps the dashes of an id", file: "20261024T093005Z-my-session-2.json", saved: { id: "my-session-2", savedAt: new Date("2026-10-24T09:30:05Z") } },
  { name: "knows no session in last.json", file: "last.json", saved: null },
  { name: "knows no session in another file", file: "20261024T093005Z-ab12.json.tmp", saved: null },
];

export const ARCHIVE_CASES: readonly { name: string; file: string; at: Date | null }[] = [
  { name: "reads the instant of an archive", file: "20261024T093005Z-archived.json", at: new Date("2026-10-24T09:30:05Z") },
  { name: "takes a session of the history for no archive", file: "20261024T093005Z-ab12.json", at: null },
  { name: "takes the session of now for no archive", file: "last.json", at: null },
];

/** What describeSession answers for an empty session, with `over` in its place. */
const outline = (over: Partial<SessionOutline>): SessionOutline =>
  ({ heading: "", requests: [], lastRequest: "", lastAnswer: "", count: 0, ...over });

const SUMMARY = `${COMPACTED_HEADER}\n1. The request: port the parser, tests green.\n2. Keep the old names.`;

export const OUTLINE_CASES: readonly { name: string; title: string; messages: SessionMsg[]; outline: SessionOutline }[] = [
  {
    name: "a titled session by its title",
    title: " Parser\n work ",
    messages: msgs([["user", "fix\n  it"], ["assistant", "Done.\nAll green."]]),
    outline: outline({ heading: "Parser work", requests: ["fix\n  it"], lastRequest: "fix it", lastAnswer: "Done. All green.", count: 2 }),
  },
  {
    name: "an untitled session by its first request, past the notes and the messages the program wrote",
    title: "",
    messages: msgs([["note", "[Operator shell: x]"], ["user", "[turn-context]\ndate"], ["user", "fix\n the parser"], ["assistant", "Done."], ["user", "add a test"]]),
    outline: outline({ heading: "fix the parser", requests: ["fix\n the parser", "add a test"], lastRequest: "add a test", count: 5 }),
  },
  {
    name: "the last request typed and the answer to what followed it, not the requests the program sent",
    title: "",
    messages: msgs([["user", "plan it"], ["assistant", "A plan."], ["user", `${PLAN_REQUEST_OPENING} Carry it out.`], ["assistant", "Built."], ["user", SUMMARY_PROMPT], ["assistant", " "]]),
    outline: outline({ heading: "plan it", requests: ["plan it"], lastRequest: "plan it", lastAnswer: "Built.", count: 6 }),
  },
  {
    name: "a compacted session by what its summary says was asked, when its first request is gone",
    title: "",
    messages: msgs([["user", "[turn-context]\ndate"], ["system", SUMMARY], ["user", "go on"]]),
    outline: outline({ heading: "port the parser, tests green.", requests: ["go on"], lastRequest: "go on", count: 3 }),
  },
  {
    name: "a compacted session by a request written under its label, in emphasis",
    title: "",
    messages: msgs([["system", `${COMPACTED_HEADER}\n\n**1. The request:**\n- port the parser`]]),
    outline: outline({ heading: "port the parser", count: 1 }),
  },
  {
    name: "a compacted session by the line under a bare heading of its summary",
    title: "",
    messages: msgs([["system", `${COMPACTED_HEADER}\n\n## The request\n\nport the parser`]]),
    outline: outline({ heading: "port the parser", count: 1 }),
  },
  {
    name: "a compacted session by its first request when the compaction kept it",
    title: "",
    messages: msgs([["user", "port it"], ["system", SUMMARY], ["assistant", "Ported."]]),
    outline: outline({ heading: "port it", requests: ["port it"], lastRequest: "port it", lastAnswer: "Ported.", count: 3 }),
  },
  {
    name: "a session cut without a summary by the first request left",
    title: "",
    messages: msgs([["system", SNIP_NOTICE], ["user", "go on"]]),
    outline: outline({ heading: "go on", requests: ["go on"], lastRequest: "go on", count: 2 }),
  },
  {
    name: "nothing when nothing was asked, an answer included",
    title: "",
    messages: msgs([["note", "ls"], ["assistant", "Hello."]]),
    outline: outline({ count: 2 }),
  },
];

/** The session the searches are made in. */
export const SEARCHED_SESSION = { title: "Parser rewrite", requests: ["number the témoins", "fix the Table"] };

export const SEARCH_CASES: readonly { name: string; words: string; found: boolean }[] = [
  { name: "finds a word of the title, case aside", words: "PARSER", found: true },
  { name: "finds a word typed without its accent", words: "temoins", found: true },
  { name: "finds a word typed with an accent the text lacks", words: "tablé", found: true },
  { name: "finds words of the title and of two requests, in any order", words: "table  number rewrite", found: true },
  { name: "finds nothing when one of the words is missing", words: "parser lexer", found: false },
];

const A = msgs([["user", "fix"], ["assistant", "Done."]]);

export const VERSION_CASES: readonly { name: string; newer: SessionMsg[]; older: SessionMsg[]; goesOn: boolean }[] = [
  { name: "goes on from itself", newer: A, older: A, goesOn: true },
  { name: "goes on from the messages it starts with", newer: [...A, ...msgs([["user", "more"]])], older: A, goesOn: true },
  { name: "does not go on from a longer one", newer: A.slice(0, 1), older: A, goesOn: false },
  { name: "does not go on from one whose message it changed", newer: msgs([["user", "fix"], ["assistant", "No."], ["user", "more"]]), older: A, goesOn: false },
  { name: "does not go on from one whose message has another role", newer: msgs([["user", "fix"], ["user", "Done."]]), older: A, goesOn: false },
];
