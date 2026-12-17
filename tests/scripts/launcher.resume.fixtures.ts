// The sessions the launchers archive, list and resume: session files as the runtime writes them, at a given time, and
// the cases both launchers answer alike.
import { mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PWSH, TOOL_REPL, read, sessionScene, slugOf } from "./launcher.fixtures.ts";
import {
  COMPACTED_HEADER, PLAN_REQUEST_OPENING, SUMMARY_REQUEST_LABEL, SUMMARY_REQUEST_OPENING, TOOL_TRACE_MARKER, TURN_CONTEXT_MARKER, VERIFY_REQUEST_OPENING,
} from "../../src/shared/domain/markers.ts";

/** Both launchers: the PowerShell one runs where pwsh is installed. */
export const LAUNCHERS = [
  { name: "orkeon-code", shell: "bash", skip: false },
  { name: "orkeon-code.ps1", shell: "pwsh", skip: PWSH ? false : "pwsh is not on PATH" },
] as const;

export type Shell = (typeof LAUNCHERS)[number]["shell"];

/** A session to write: its requests by default, or its messages with their role; its State as JSON; saved at `at` (UTC).
 *  `text` edits the file's text, for a file the runtime did not finish or write that way. */
export interface SavedSession {
  id: string; title?: string | null; requests?: string[]; messages?: [role: string, content: string][]; state?: string; at?: string;
  text?: (whole: string) => string;
}

/** A string as System.Text.Json writes it by default: every character it does not know as safe is a \uXXXX escape. */
const jsonString = (text: string): string => `"${text.replace(/[^ -~]|["'&<>+`\\]/gu, (c) =>
  ({ "\n": "\\n", "\t": "\\t", "\r": "\\r", "\\": "\\\\" })[c]
    ?? [...Array(c.length).keys()].map((i) => `\\u${c.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0")}`).join(""))}"`;

/** The compact text of a session file. */
export function sessionText(s: SavedSession): string {
  const messages = s.messages ?? (s.requests ?? ["m0"]).map((r): [string, string] => ["user", r]);
  const list = messages.map(([role, content]) => `{"Role":"${role}","Content":${jsonString(content)},"Timestamp":null}`).join(",");
  const whole = `{"SessionId":"${s.id}","Title":${s.title ? jsonString(s.title) : "null"},"Messages":[${list}],"State":${s.state ?? '{"Title":"of the state"}'}}`;
  return (s.text ?? ((t) => t))(whole);
}

/** The name a start gives a session in the history. */
const historyName = (s: SavedSession, suffix = ""): string => `${(s.at ?? "2026-12-01T08:00:00Z").replace(/[-:]/g, "")}-${s.id}${suffix}.json`;

/** A scene whose files are written with their time: `last` and `archived` where the REPL leaves them, `kept` in the
 *  history, under the name a start gives it. Times are read and shown in UTC. */
export function resumeScene(shell: Shell) {
  const s = sessionScene(shell);
  const put = (dir: string, name: string, session: SavedSession) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), sessionText(session));
    const at = new Date(session.at ?? "2026-12-01T08:00:00Z");
    utimesSync(join(dir, name), at, at);
  };
  const open = join(s.own, "sessions", slugOf(s.project));
  return {
    ...s,
    run: (args: string[], env: Record<string, string> = {}, bin: Record<string, string> = {}, tty?: string) =>
      s.run(args, { TZ: "UTC", ...env }, { ...TOOL_REPL, ...bin }, tty),
    last: (session: SavedSession) => put(open, "last.json", session),
    archived: (name: string, session: SavedSession) => put(open, `${name}-archived.json`, session),
    kept: (session: SavedSession, suffix = "") => put(join(s.own, "history"), historyName(session, suffix), session),
    /** A file of the history under any name. */
    keptAs: (name: string, session: SavedSession) => put(join(s.own, "history"), name, session),
    /** Something that is no file where the runtime saves the session: no start archives it. */
    blockLast: () => mkdirSync(join(open, "last.json"), { recursive: true }),
    /** How many messages each history file holds, by file name. */
    lengths: () => Object.fromEntries(s.history().map((f) =>
      [f, JSON.parse(readFileSync(join(s.own, "history", f), "utf-8")).Messages.length])),
    /** The session a start put back for the runtime to load. */
    reloaded: () => JSON.parse(readFileSync(join(open, "last.json"), "utf-8")) as { SessionId: string; Messages: unknown[] },
  };
}

/** The lines of the list: those that open with a number. */
export const listed = (stderr: string): string[] => stderr.split(/\r?\n/).filter((l) => /^ *\d+ {2}/.test(l));

// ── Two copies of one session ───────────────────────────────────────────────

const A = "aaaa1111bbbb2222";
/** What the history and the REPL leave, and the files (time, id, messages) that stand after the next start. */
export const COPIES: readonly { name: string; kept: SavedSession; archived?: SavedSession; last: SavedSession; stand: Record<string, number> }[] = [
  {
    name: "a session loaded from the history then continued replaces its copy",
    kept: { id: A, requests: ["one", "two"], at: "2026-12-01T08:00:00Z" },
    last: { id: A, requests: ["one", "two", "three"], at: "2026-12-02T08:00:00Z" },
    stand: { [`20261202T080000Z-${A}.json`]: 3 },
  },
  {
    name: "a short old copy saved last leaves the longer one that holds its turns and more",
    kept: { id: A, requests: ["one"], at: "2026-12-01T08:00:00Z" },
    archived: { id: A, requests: ["one", "two", "three"], at: "2026-12-02T08:00:00Z" },
    last: { id: A, requests: ["one"], at: "2026-12-02T09:00:00Z" },
    stand: { [`20261202T080000Z-${A}.json`]: 3, [`20261202T090000Z-${A}.json`]: 1 },
  },
  {
    name: "a compacted session, shorter with newer work, stands beside the copy that holds the turns it summed up",
    kept: { id: A, requests: ["one", "two", "three"], at: "2026-12-01T08:00:00Z" },
    last: { id: A, messages: [["user", "[compacted] one to three"], ["user", "four"]], at: "2026-12-02T08:00:00Z" },
    stand: { [`20261201T080000Z-${A}.json`]: 3, [`20261202T080000Z-${A}.json`]: 2 },
  },
  {
    name: "a session rewound then continued otherwise stands beside the copy of the turns taken back",
    kept: { id: A, requests: ["one", "two", "three"], at: "2026-12-01T08:00:00Z" },
    last: { id: A, requests: ["one", "other"], at: "2026-12-02T08:00:00Z" },
    stand: { [`20261201T080000Z-${A}.json`]: 3, [`20261202T080000Z-${A}.json`]: 2 },
  },
  {
    name: "an older copy arriving late, its turns all in a newer one, is dropped",
    kept: { id: A, requests: ["one", "two"], at: "2026-12-03T08:00:00Z" },
    last: { id: A, requests: ["one"], at: "2026-12-02T08:00:00Z" },
    stand: { [`20261203T080000Z-${A}.json`]: 2 },
  },
  {
    name: "two different copies of the same second are both kept",
    kept: { id: A, requests: ["one"], at: "2026-12-01T08:00:00Z" },
    last: { id: A, requests: ["other"], at: "2026-12-01T08:00:00Z" },
    stand: { [`20261201T080000Z-${A}.json`]: 1, [`20261201T080000Z-${A}-2.json`]: 1 },
  },
];

const cutAfter = (part: string) => (whole: string): string => whole.slice(0, whole.indexOf(part) + part.length);
/** A copy kept and a later one saved last, one of which cannot be read whole: neither may stand for the other. */
export const UNREADABLE_COPIES: readonly { name: string; kept: Partial<SavedSession>; last: Partial<SavedSession> }[] = [
  { name: "an older copy cut before its messages", kept: { requests: ["one"], text: cutAfter('"Title":null') }, last: { requests: ["one", "two"] } },
  { name: "an older copy cut between two messages", kept: { requests: ["one", "two"], text: cutAfter('"Timestamp":null},') }, last: { requests: ["one", "three"] } },
  { name: "an older copy cut inside a message", kept: { requests: ["one"], text: cutAfter('"Content":"on') }, last: { requests: ["one", "two"] } },
  { name: "a newer copy cut after messages the older holds", kept: { requests: ["one"] }, last: { requests: ["one", "two"], text: cutAfter('"Timestamp":null},') } },
  { name: "an older copy whose content is not a text", kept: { requests: ["one"], text: (t) => t.replace('"one"', '[{"text":"one"}]') },
    last: { requests: ["one"], text: (t) => t.replace('"one"', '[{"text":"two"}]') } },
];
/** The kept copy and the last one of a case, and the names both have after a start. */
export function unreadableScene(shell: Shell, c: (typeof UNREADABLE_COPIES)[number]) {
  const s = resumeScene(shell);
  const kept = { id: A, at: "2026-12-01T08:00:00Z", ...c.kept };
  const last = { id: A, at: "2026-12-02T08:00:00Z", ...c.last };
  s.kept(kept);
  s.last(last);
  return { s, names: [historyName(kept), historyName(last)] };
}

/** State keys the runtime writes as they come: two that differ by case, and an empty one. */
export const ODD_STATE = '{"src/A.ts":1,"src/a.ts":2,"":3,"Messages":[]}';

/** A whole session, 1, and one cut short, 2. */
export function oneUnreadable(shell: Shell) {
  const s = resumeScene(shell);
  s.kept({ id: "whole", title: "Whole", at: "2026-12-02T08:00:00Z" });
  s.kept({ id: "broken", title: "Broken", at: "2026-12-01T08:00:00Z", text: cutAfter('"Messages":[') });
  return s;
}

/** Seven copies of one session that lack a turn of each other, then two older sessions. */
export function manyCopies(shell: Shell) {
  const s = resumeScene(shell);
  for (let day = 1; day <= 7; day++) s.kept({ id: A, requests: [`turn of day ${day}`], at: `2026-12-1${day}T08:00:00Z` });
  s.kept({ id: "second", at: "2026-12-05T08:00:00Z" });
  s.kept({ id: "third", at: "2026-12-04T08:00:00Z" });
  return s;
}
/** What stands of them when two sessions are kept. */
export const TWO_SESSIONS_KEPT = ["20261205T080000Z-second.json", ...[3, 4, 5, 6, 7].map((day) => `2026121${day}T080000Z-${A}.json`)];

/** Two copies of the same second, the later archived under the suffix -2. */
export function sameSecondCopies(shell: Shell) {
  const s = resumeScene(shell);
  s.kept({ id: A, title: "Archived first" });
  s.kept({ id: A, title: "Archived second" }, "-2");
  return s;
}

/** The history of a session extended, left for another, then reloaded in its older, shorter copy. */
export function twoCopies(shell: Shell) {
  const s = resumeScene(shell);
  s.kept({ id: A, requests: ["one", "two", "three"], at: "2026-12-02T08:00:00Z" });
  s.kept({ id: A, requests: ["one"], at: "2026-12-02T09:00:00Z" });
  return s;
}

// ── What a session is listed by ─────────────────────────────────────────────

const SUMMARY = (text: string): [string, string] => ["system", `${COMPACTED_HEADER}\n${text}`];
const LONG = "Rewrite the whole parser of the quoted strings so that it never reads past the end of a line";
/** A session, and the words its line ends with. */
export const LABELS: readonly { name: string; session: Omit<SavedSession, "id">; label: string }[] = [
  { name: "its title", session: { title: "Fix the parser", requests: ["hello"] }, label: "Fix the parser" },
  { name: "the first request typed when it has no title", session: { requests: ["Why is it slow?", "And now?"] }, label: "Why is it slow?" },
  { name: "the first request typed, past every request the program wrote", session: { messages: [
    ["system", "You are an assistant"], ["user", `${TURN_CONTEXT_MARKER} cwd /workspace`], ["user", COMPACTED_HEADER],
    ["assistant", "Done."], ["user", `${TOOL_TRACE_MARKER} read a.ts`], ["user", PLAN_REQUEST_OPENING], ["user", `${SUMMARY_REQUEST_OPENING}.`],
    ["user", `${VERIFY_REQUEST_OPENING}README.md`], ["user", "[bug] it fails"],
  ] }, label: "[bug] it fails" },
  { name: "what the summary says was asked when the first request was compacted", session: { messages: [
    ["system", "[compact-boundary]"], SUMMARY(`## Summary\n\n1. ${SUMMARY_REQUEST_LABEL} port the lexer\n2. Words: be brief`), ["user", "go on"],
  ] }, label: "Summary" },
  { name: "what the summary says under its label", session: { messages: [SUMMARY(`1. **${SUMMARY_REQUEST_LABEL}**\n   - port the **lexer**`)] }, label: "port the lexer" },
  { name: "what the summary says behind its label", session: { messages: [SUMMARY(`1. ${SUMMARY_REQUEST_LABEL} port the lexer\n2. Words: none`)] }, label: "port the lexer" },
  { name: "the request kept at the head of a compacted session", session: { messages: [["user", "Port the lexer"], SUMMARY("1. Other")] }, label: "Port the lexer" },
  { name: "(untitled) when nobody typed anything", session: { messages: [["user", PLAN_REQUEST_OPENING]] }, label: "(untitled)" },
  { name: "characters, not their escapes, surrogate pairs included", session: { requests: ['Déjà vu: "a\\b" 😀 <ok>'] }, label: 'Déjà vu: "a\\b" 😀 <ok>' },
  { name: "one line, without a control character", session: { requests: ["\n first\r\n\tsecond\u001b[31m red\u0007\u009b2J\u202e end\u007f"] }, label: "first second [31m red 2J end" },
  { name: "its first words when it is long", session: { title: LONG }, label: "Rewrite the whole parser of the quoted strings so that it..." },
  { name: "its first characters when it is one long word", session: { title: "é".repeat(80) }, label: `${"é".repeat(57)}...` },
];

/** A title of exactly the width of the list. */
export const FULL_WIDTH = "x".repeat(60);

// ── A choice in words ───────────────────────────────────────────────────────

/** Three sessions, newest first: 1 deadbeef…, 2 fade0000… (untitled), 3 1234abcd…. */
export function threeSessions(shell: Shell) {
  const s = resumeScene(shell);
  s.kept({ id: "1234abcd00000000", title: "Parser of strings", requests: ["Fix the quotes"], at: "2026-12-01T08:00:00Z" });
  s.kept({ id: "fade000011112222", messages: [["user", "Speed the Parser up"], ["assistant", "The lexer is slow"], ["user", "and the deadline?"]], at: "2026-12-02T08:05:00Z" });
  s.kept({ id: "deadbeef33334444", title: "Déjà vu", requests: ["Plan 2027 budget"], at: "2026-12-03T18:30:00Z" });
  return s;
}

/** Words that name one session of threeSessions, and its id. */
export const ONE_MATCH: readonly { name: string; args: string[]; id: string }[] = [
  { name: "a word of a title, case aside", args: ["--resume", "STRINGS"], id: "1234abcd00000000" },
  { name: "a word of a later request", args: ["--resume", "deadline"], id: "fade000011112222" },
  { name: "several arguments, all of them searched", args: ["--resume", "quotes", "parser"], id: "1234abcd00000000" },
  { name: "several words in one argument", args: ["--resume", " speed  parser "], id: "fade000011112222" },
  { name: "words after =", args: ["--resume=speed parser"], id: "fade000011112222" },
  { name: "words up to the next option", args: ["--resume", "speed", "parser", "--llm-log"], id: "fade000011112222" },
  { name: "the start of an id, case aside", args: ["--resume", "DEADBEEF"], id: "deadbeef33334444" },
  { name: "an accented word", args: ["--resume", "Déjà"], id: "deadbeef33334444" },
  { name: "a number of the list", args: ["--resume", "2"], id: "fade000011112222" },
  { name: "digits past the list, the start of an id", args: ["--resume", "1234"], id: "1234abcd00000000" },
  { name: "the start of an id of 8 characters, alone", args: ["--resume", "deadbeef"], id: "deadbeef33334444" },
];

/** Words that are subcommands of the launcher when they come first. */
export const SUBCOMMAND_WORDS: readonly string[][] = [["run", "tests"], ["trust"], ["setup"], ["runtime"]];
/** A session asked with all of them. */
export function subcommandSession(shell: Shell) {
  const s = resumeScene(shell);
  s.kept({ id: "abc123", title: "run the tests, trust the setup of the runtime" });
  return s;
}

/** Choices that name several sessions of threeSessions, and the numbers listed. */
export const SEVERAL_MATCHES: readonly { name: string; choice: string; numbers: string[] }[] = [
  { name: "words two sessions hold", choice: "parser", numbers: ["2", "3"] },
  { name: "a short start of an id that is also the start of a word", choice: "dead", numbers: ["1", "2"] },
];

/** Choices threeSessions has no session for. */
export const NO_MATCH: readonly { name: string; choice: string }[] = [
  { name: "a word of an answer alone", choice: "lexer" },
  { name: "digits, even those of a request", choice: "2027" },
  { name: "words of two sessions", choice: "strings speed" },
];

/** What is typed at the prompt of threeSessions, and the session it resumes. */
export const TYPED: readonly { name: string; args: string[]; typed: string; id: string }[] = [
  { name: "the number typed", args: ["--resume"], typed: "3\n", id: "1234abcd00000000" },
  { name: "the newest on Enter", args: ["--resume"], typed: "\n", id: "deadbeef33334444" },
  { name: "the words typed", args: ["--resume"], typed: "deadline\n", id: "fade000011112222" },
  { name: "the newest of the matches on Enter", args: ["--resume", "parser"], typed: "\n", id: "fade000011112222" },
  { name: "the number typed after the matches", args: ["--resume", "parser"], typed: "3\n", id: "1234abcd00000000" },
  { name: "what is typed after a choice nothing matches", args: ["--resume"], typed: "zzz\n1\n", id: "deadbeef33334444" },
];

// ── The platform's date ─────────────────────────────────────────────────────

/** `date` and `stat` of macOS as the launcher meets them: -r takes seconds alone, -d sets the kernel and prints now,
 *  `stat -f %m` gives a file's time. */
export const BSD_DATE: Record<string, string> = {
  date: `#!/bin/sh
utc=""; [ "$1" != -u ] || { utc=-u; shift; }
case "$1" in
  -r) case "$2" in *[!0-9]*) echo "date: illegal time format" >&2; exit 1 ;; esac; exec /usr/bin/date $utc -d "@$2" "$3" ;;
  -d) shift 2 ;;
esac
exec /usr/bin/date $utc "$@"
`,
  stat: `#!/bin/sh\n[ "$1 $2" = "-f %m" ] || exit 1\nexec /usr/bin/stat -c %Y "$3"\n`,
};

/** A platform that tells no file's time, its clock stopped. */
export const NO_FILE_TIME: Record<string, string> = {
  date: `#!/bin/sh\ncase "$*" in *-r*|*-d*) exit 1 ;; "-u +%Y%m%dT%H%M%SZ") echo 20261224T120000Z ;; *) echo 2026-12-24T12:00:00Z ;; esac\n`,
  stat: "#!/bin/sh\nexit 1\n",
};

/** 50 sessions of about 300 KB, and the last one to archive, the copy of one of them continued. */
export function heavyHistory() {
  const s = resumeScene("bash");
  const answer = `Voilà: ${"let a = \"é\" + b;\n".repeat(150)}`;
  const messages = (count: number): [string, string][] => Array.from({ length: count }, (_, i) => [i % 2 ? "assistant" : "user", i % 2 ? answer : `question ${i}`]);
  for (let i = 10; i < 60; i++) s.kept({ id: `heavy${i}`, messages: messages(120), at: `2026-11-20T08:00:${i}Z` });
  s.last({ id: "heavy30", messages: messages(122), at: "2026-12-01T08:00:00Z" });
  return s;
}

// ── The openings of the requests the program writes ─────────────────────────

/** Those of markers.ts, sorted. */
export const PROGRAM_OPENINGS = [
  TURN_CONTEXT_MARKER, TOOL_TRACE_MARKER, COMPACTED_HEADER.slice(0, COMPACTED_HEADER.indexOf("]") + 1),
  PLAN_REQUEST_OPENING, SUMMARY_REQUEST_OPENING, VERIFY_REQUEST_OPENING,
].sort();

/** The quoted strings of the launcher's own list, PROGRAM_OPENINGS=( … ) or $ProgramOpenings = @( … ), sorted. */
export function openingsOf(launcher: string): string[] {
  const list = /^\$?program_?openings ?= ?@?\(\n([\s\S]*?)\n\)$/im.exec(read(launcher));
  return [...(list?.[1] ?? "").matchAll(/^ {2}'(.*)',?$/gm)].map((m) => m[1]).sort();
}

/** The launcher's own copies of the summary's header and of the label of what was asked, SUMMARY_HEADER and SUMMARY_LABEL. */
export const summaryTextsOf = (launcher: string): (string | undefined)[] =>
  ["header", "label"].map((what) => new RegExp(`^\\$?summary_?${what} ?= ?'(.*)'$`, "im").exec(read(launcher))?.[1]);
export const SUMMARY_TEXTS = [COMPACTED_HEADER, SUMMARY_REQUEST_LABEL];
