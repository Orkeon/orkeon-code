// Saved sessions and buffers /resume reads.
import { HOW_TO_RESUME } from "../../../../src/commands/_lib/session/messages.ts";
import { FakeChooser } from "../../../support/doubles/fake-chooser.ts";
import { FakeClock } from "../../../support/doubles/fake-clock.ts";
import { FakeSessionSwitch } from "../../../support/doubles/fake-session-switch.ts";
import { FakeFiles } from "../../../support/doubles/fake-files.ts";
import { FakeSessionStore } from "../../../support/doubles/fake-session-store.ts";
import { savedFile } from "../../../support/fixtures/saved-sessions.ts";

/** The files and the session store runResume reads, empty, the clock at 2026-10-24T10:00:00Z, and the switch
 *  a persisting host serves; a console without panels. */
export function resumeDeps() {
  const clock = new FakeClock();
  return { files: new FakeFiles(), session: new FakeSessionStore(), switch: new FakeSessionSwitch(), clock: clock.now };
}

/** resumeDeps on a console with panels, where the person answers `answers`. */
export function panelDeps(...answers: (string | null)[]) {
  const chooser = new FakeChooser();
  chooser.answers = answers;
  return { ...resumeDeps(), chooser };
}

/** The archive the session of now goes to, beside the switch's own file, at the clock's instant. */
export const ARCHIVE = "/sessions/proj-1a2b3c/20261024T100000Z-archived.json";

export const OLDER = "20261023T080000Z-aaa.json";
export const NEWER = "20261024T095500Z-bbb.json";

/** Two saved sessions, the older one untitled, both about the parser. */
export const TWO_SESSIONS = {
  [OLDER]: savedFile(null, [["user", "why does the parser fail?"], ["assistant", "A missing comma."]]),
  [NEWER]: savedFile("Fix the parser", [["user", "fix it"], ["assistant", "Done."], ["user", "add a test"]]),
};

export const TWO_SESSIONS_TABLE = [
  { n: "1", session: "Fix the parser", saved: "5 min ago", messages: "3", id: "bbb" },
  { n: "2", session: "why does the parser fail?", saved: "1 day ago", messages: "2", id: "aaa" },
];

/** The panel's options over TWO_SESSIONS, their columns aligned. */
export const TWO_SESSIONS_OPTIONS = [
  { value: NEWER, label: "5 min ago  3 msg  Fix the parser → add a test" },
  { value: OLDER, label: "1 day ago  2 msg  why does the parser fail?" },
];

export const TWO_SESSIONS_LINES = [
  "2 saved session(s) of this project, newest first.",
  HOW_TO_RESUME,
];

export const LOADED_OLDER = [
  'resumed "why does the parser fail?" (5 message(s)): the next turn continues it.',
  "  you: why does the parser fail?",
  "  assistant: A missing comma.",
  "The session you left is kept: /resume shows it from the next start of orkeon-code.",
].join("\n");
