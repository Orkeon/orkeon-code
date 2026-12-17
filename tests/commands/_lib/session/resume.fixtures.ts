// Saved sessions and buffers /resume reads.
import { HOW_TO_RESUME } from "../../../../src/commands/_lib/session/messages.ts";
import { LOADED_SESSION_STATE_KEY } from "../../../../src/shared/domain/session-keys.ts";
import { FakeChooser } from "../../../support/doubles/fake-chooser.ts";
import { FakeClock } from "../../../support/doubles/fake-clock.ts";
import { FakeSessionActivity } from "../../../support/doubles/fake-session-activity.ts";
import type { FakeSavedSession } from "../../../support/doubles/fake-session-history.ts";
import { FakeSessionSwitch } from "../../../support/doubles/fake-session-switch.ts";
import { FakeSessionStore } from "../../../support/doubles/fake-session-store.ts";
import { historyOf, savedSession } from "../../../support/fixtures/saved-sessions.ts";

/** Two saved sessions, the older one untitled, both about the parser. */
export const NEWER = savedSession("bbb", "2026-10-24T09:55:00Z", "Fix the parser",
  [["user", "fix it"], ["assistant", "Done."], ["user", "add a test"]]);
export const OLDER = savedSession("aaa", "2026-10-23T08:00:00Z", "",
  [["user", "why does the parser fail?"], ["assistant", "A missing comma."]]);
export const TWO_SESSIONS = [NEWER, OLDER];

/** What runResume reads: `sessions` saved, a session of now that holds one message, the conversation at rest, the clock
 *  at 2026-10-24T10:00:00Z, and the switch a persisting host serves; a console without panels. */
export function resumeDeps(sessions: readonly FakeSavedSession[] = TWO_SESSIONS) {
  const session = new FakeSessionStore();
  session.messages = [{ role: "user", content: "hello" }];
  return {
    history: historyOf(sessions), session, activity: new FakeSessionActivity(), switch: new FakeSessionSwitch(), clock: new FakeClock().now,
  };
}

/** resumeDeps on a console with panels, where the person answers `answers`. */
export function panelDeps(sessions: readonly FakeSavedSession[] = TWO_SESSIONS, ...answers: (string | null)[]) {
  const chooser = new FakeChooser();
  chooser.answers = answers;
  return { ...resumeDeps(sessions), chooser };
}

/** resumeDeps once OLDER was resumed and a turn added to it. */
export function olderOpenDeps(sessions: readonly FakeSavedSession[] = TWO_SESSIONS) {
  const deps = resumeDeps(sessions);
  deps.session.state.set(LOADED_SESSION_STATE_KEY, "aaa");
  deps.session.messages = [...OLDER.messages, { role: "user", content: "fix it then" }];
  return deps;
}

/** A newer version of OLDER, under its id: what was asked once the conversation was cleared. */
export const CLEARED_SINCE = {
  ...savedSession("aaa", "2026-10-24T09:50:00Z", "", [["user", "write the changelog"]]),
  ref: { path: "/sessions/proj-1a2b3c/20261024T095000Z-archived.json", id: "aaa", savedAt: new Date("2026-10-24T09:50:00Z") },
};

/** The archive the session of now goes to, beside the switch's own file, at the clock's instant. */
export const ARCHIVE = "/sessions/proj-1a2b3c/20261024T100000Z-archived.json";

export const TWO_SESSIONS_TABLE = [
  { n: "1", session: "Fix the parser", saved: "5 min ago", messages: "3", id: "bbb" },
  { n: "2", session: "why does the parser fail?", saved: "1 day ago", messages: "2", id: "aaa" },
];

/** The panel's options over TWO_SESSIONS. */
export const TWO_SESSIONS_OPTIONS = [
  { value: NEWER.ref.path, label: "5 min ago  3 msg  Fix the parser → add a test" },
  { value: OLDER.ref.path, label: "1 day ago  2 msg  why does the parser fail?" },
];

export const TWO_SESSIONS_LINES = [
  "2 saved session(s) of this project, newest first.",
  HOW_TO_RESUME,
];

/** Ten sessions about the parser among twelve, the ones of rank 2 and 3 left out, the ages and the counts of two widths. */
export const SEARCHED_AMONG_TWELVE = Array.from({ length: 12 }, (_, i) => {
  const subject = i === 1 || i === 2 ? "Lexer" : "Parser";
  return savedSession(`s${i + 1}`, new Date(Date.parse("2026-10-24T09:58:00Z") - i * 60 * 60_000).toISOString(), subject,
    Array.from({ length: i === 0 ? 10 : 1 }, () => ["user", subject] as const));
});

/** The first labels and the last one of the search's panel: the number of the list, and the columns aligned. */
export const SEARCH_LABELS = [
  "#1   2 min ago  10 msg  Parser",
  "#4   3 h ago     1 msg  Parser",
  "#12  11 h ago    1 msg  Parser",
];

const LONG_REQUEST = "word ".repeat(100).trim();
export const LONG_SESSION = savedSession("0123456789abcdef", "2026-10-24T09:55:00Z", "title ".repeat(30), [["user", LONG_REQUEST], ["assistant", LONG_REQUEST]]);
/** LONG_SESSION in the panel: the heading cut at 70 characters, the request at 60. */
export const LONG_LABEL = `5 min ago  2 msg  ${"title ".repeat(11).trim()}… → ${"word ".repeat(11).trim()}…`;
/** LONG_SESSION in the list: the heading cut for a row of 80 columns, the id at its first 8 characters. */
export const LONG_ROW = { n: "1", session: `${"title ".repeat(7).trim()}…`, saved: "5 min ago", messages: "2", id: "01234567" };
/** LONG_SESSION once loaded: the heading cut at 70 characters, each turn at 300. */
export const LONG_LOADED = [
  `resumed "${"title ".repeat(11).trim()}…" (5 message(s)): the next turn continues it.`,
  `  you: ${"word ".repeat(59).trim()}…`,
  `  assistant: ${"word ".repeat(59).trim()}…`,
  "The session you left is kept: /resume shows it.",
].join("\n");

const RESUMED_OLDER = [
  'resumed "why does the parser fail?" (5 message(s)): the next turn continues it.',
  "  you: why does the parser fail?",
  "  assistant: A missing comma.",
];
export const LOADED_OLDER = [...RESUMED_OLDER, "The session you left is kept: /resume shows it."].join("\n");
/** The same load from a session that held no message. */
export const LOADED_OLDER_FROM_EMPTY = RESUMED_OLDER.join("\n");

/** A turn of /assistant that runs, and what a load says meanwhile. */
export const RUNNING_TURN = { command: "assistant", ticket: "t1", waiting: false };
export const TURN_RUNS = "/assistant (t1) is still running in this session: no session can be resumed until it has ended. /resume again then.";
export const BUSY_CASES = [
  { name: "a turn runs", writer: RUNNING_TURN, text: TURN_RUNS },
  {
    name: "a line waits for its turn",
    writer: { command: "assistant", ticket: "t2", waiting: true },
    text: "a line of /assistant (t2) waits for its turn in this session: no session can be resumed until it has ended. /resume again then.",
  },
];
