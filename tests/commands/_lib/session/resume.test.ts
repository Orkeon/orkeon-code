// /resume (commands/_lib/session/resume.ts) over FakeSessionHistory, FakeSessionStore and FakeSessionSwitch: the saved
// sessions offered or listed, the one a choice names loaded in place, and what keeps it from being loaded. Run:
//   node --test tests/commands/_lib/session/resume.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { SHOWN_SESSIONS, runResume } from "../../../../src/commands/_lib/session/resume.ts";
import type { SessionRow } from "../../../../src/commands/_lib/session/resume.ts";
import { HOW_TO_RESUME, NO_SWITCH, RESUME_LEFT } from "../../../../src/commands/_lib/session/messages.ts";
import { LOADED_SESSION_STATE_KEY } from "../../../../src/shared/domain/session-keys.ts";
import {
  ARCHIVE, BUSY_CASES, CLEARED_SINCE, LOADED_OLDER, LOADED_OLDER_FROM_EMPTY, LONG_LABEL, LONG_LOADED, LONG_ROW, LONG_SESSION, NEWER, OLDER, RUNNING_TURN,
  SEARCHED_AMONG_TWELVE, SEARCH_LABELS, TURN_RUNS, TWO_SESSIONS, TWO_SESSIONS_LINES, TWO_SESSIONS_OPTIONS, TWO_SESSIONS_TABLE,
  olderOpenDeps, panelDeps, resumeDeps,
} from "./resume.fixtures.ts";
import { FakeChooser } from "../../../support/doubles/fake-chooser.ts";
import { manySessions } from "../../../support/fixtures/saved-sessions.ts";

describe("/resume — the saved sessions", () => {
  it("lists them numbered, newest first, with what each is recognised by, and says how to bring one back", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([view.lines, view.table], [TWO_SESSIONS_LINES, TWO_SESSIONS_TABLE]);
  });

  it("reads the newest ones only, and names the others", async () => {
    // Arrange
    const deps = resumeDeps(manySessions(SHOWN_SESSIONS + 2));

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual(
      [(view.table as object[]).length, deps.history.reads.length, view.lines![0]],
      [SHOWN_SESSIONS, SHOWN_SESSIONS, "12 saved session(s) of this project, newest first (2 more: orkeon-code --resume lists them all)."],
    );
  });

  it("keeps a row within 80 columns, and the id at the length that names it", async () => {
    // Arrange
    const deps = resumeDeps([LONG_SESSION]);

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual(view.table, [LONG_ROW]);
  });

  it("shows an unreadable file as such", async () => {
    // Arrange
    const deps = resumeDeps([OLDER]);
    deps.history.readErrors.set(OLDER.ref.path, new Error("bad JSON\nat Parse"));

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual(view.table, [{ n: "1", session: "(unreadable: bad JSON)", saved: "1 day ago", messages: "?", id: "aaa" }]);
  });

  it("says so when there is none", async () => {
    // Arrange
    const deps = resumeDeps([]);

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([view.lines, view.table], [["no saved session for this project yet: the next start of orkeon-code keeps this one."], undefined]);
  });

  it("says so when the history is not mounted", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.history.sessions = null;

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual(view.lines,
      ["no saved sessions to list: the session history is not mounted (start the REPL with orkeon-code)."]);
  });

  it("lists them with show on a console with panels, without asking", async () => {
    // Arrange
    const deps = panelDeps();

    // Act
    const view = await runResume(deps, "show");

    // Assert
    deepStrictEqual([deps.chooser.asked, view.lines, view.table], [[], TWO_SESSIONS_LINES, TWO_SESSIONS_TABLE]);
  });

  it("searches the word show when it is quoted", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    const view = await runResume(deps, '"show"');

    // Assert
    strictEqual(view.text, "no saved session matches 'show' (/resume shows them).");
  });
});

describe("/resume — the session open now", () => {
  it("marks its row", async () => {
    // Arrange
    const deps = olderOpenDeps();

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual((view.table as SessionRow[]).map((row) => row.session), ["Fix the parser", "(this session) why does the parser fail?"]);
  });

  it("marks its option, the cursor left on the newest one", async () => {
    // Arrange
    const deps = { ...olderOpenDeps(), chooser: new FakeChooser() };

    // Act
    await runResume(deps);

    // Assert
    deepStrictEqual(deps.chooser.asked[0].options, [
      TWO_SESSIONS_OPTIONS[0],
      { value: OLDER.ref.path, label: "1 day ago  2 msg  (this session) why does the parser fail?" },
    ]);
  });

  it("is neither archived nor loaded over itself when it is chosen", async () => {
    // Arrange
    const deps = olderOpenDeps();

    // Act
    const view = await runResume(deps, "aaa");

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads, view],
      [[], [], { text: '"why does the parser fail?" is the session open now: nothing changed.' }]);
  });

  it("marks of two versions of its id the one the conversation goes on from", async () => {
    // Arrange
    const deps = olderOpenDeps([CLEARED_SINCE, OLDER]);

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual((view.table as SessionRow[]).map((row) => row.session), ["write the changelog", "(this session) why does the parser fail?"]);
  });

  it("loads another version of its id", async () => {
    // Arrange
    const deps = olderOpenDeps([CLEARED_SINCE, OLDER]);

    // Act
    await runResume(deps, "1");

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads], [[undefined, ARCHIVE], [CLEARED_SINCE.ref.path]]);
  });

  it("loads the saved version back once the conversation was rewound", async () => {
    // Arrange
    const deps = olderOpenDeps();
    deps.session.messages = OLDER.messages.slice(0, 1);

    // Act
    await runResume(deps, "aaa");

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads], [[undefined, ARCHIVE], [OLDER.ref.path]]);
  });

  it("is no other session that holds the same messages", async () => {
    // Arrange
    const deps = olderOpenDeps([{ ...OLDER, ref: NEWER.ref }]);

    // Act
    await runResume(deps, "bbb");

    // Assert
    deepStrictEqual(deps.switch.loads, [NEWER.ref.path]);
  });

  it("is unknown when the buffer cannot be read: the one chosen is loaded, the archive made first", async () => {
    // Arrange
    const deps = olderOpenDeps();
    deps.session.readMessagesFailure = new Error("no session tools");

    // Act
    await runResume(deps, "aaa");

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads], [[undefined, ARCHIVE], [OLDER.ref.path]]);
  });

  it("is told from one read of the buffer", async () => {
    // Arrange
    const deps = olderOpenDeps();

    // Act
    await runResume(deps, "bbb");

    // Assert
    strictEqual(deps.session.readMessagesCalls, 1);
  });
});

describe("/resume — the panel", () => {
  it("offers each session with its age, its length, what it is recognised by and its last request", async () => {
    // Arrange
    const deps = panelDeps(TWO_SESSIONS, null);

    // Act
    await runResume(deps);

    // Assert
    deepStrictEqual(deps.chooser.asked, [{ message: "Resume a session (`/resume <words>` searches them)", options: TWO_SESSIONS_OPTIONS }]);
  });

  it("offers the 50 newest ones", async () => {
    // Arrange
    const deps = panelDeps(manySessions(51), null);

    // Act
    await runResume(deps);

    // Assert
    deepStrictEqual([deps.chooser.asked[0].message, deps.chooser.asked[0].options.length],
      ["Resume a session among the 50 newest (`/resume <words>` searches them)", 50]);
  });

  it("cuts a long heading and a long request", async () => {
    // Arrange
    const deps = panelDeps([LONG_SESSION], null);

    // Act
    await runResume(deps);

    // Assert
    strictEqual(deps.chooser.asked[0].options[0].label, LONG_LABEL);
  });

  it("loads the session picked", async () => {
    // Arrange
    const deps = panelDeps(TWO_SESSIONS, OLDER.ref.path);

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([deps.switch.loads, view], [[OLDER.ref.path], { text: LOADED_OLDER }]);
  });

  it("leaves the session as it is when the panel is left", async () => {
    // Arrange
    const deps = panelDeps(TWO_SESSIONS, null);

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads, view], [[], [], { text: RESUME_LEFT }]);
  });

  it("lists the sessions instead when the host could not load the one picked", async () => {
    // Arrange
    const deps = { ...panelDeps(TWO_SESSIONS, OLDER.ref.path), switch: undefined };

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([deps.chooser.asked, view.table], [[], TWO_SESSIONS_TABLE]);
  });

  it("lists the sessions instead on a console that cannot open it", async () => {
    // Arrange
    const deps = panelDeps(TWO_SESSIONS, OLDER.ref.path);
    deps.chooser.interactive = false;

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([deps.chooser.asked, view.table], [[], TWO_SESSIONS_TABLE]);
  });
});

describe("/resume <words>", () => {
  it("loads the one session that matches, without asking", async () => {
    // Arrange
    const deps = panelDeps();

    // Act
    await runResume(deps, "parser fail");

    // Assert
    deepStrictEqual([deps.chooser.asked, deps.switch.loads], [[], [OLDER.ref.path]]);
  });

  it("reads words typed between quotes", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    await runResume(deps, "'parser fail'");

    // Assert
    deepStrictEqual(deps.switch.loads, [OLDER.ref.path]);
  });

  it("asks which one when several match, and loads it", async () => {
    // Arrange
    const deps = panelDeps(TWO_SESSIONS, NEWER.ref.path);

    // Act
    await runResume(deps, "parser");

    // Assert
    deepStrictEqual([deps.chooser.asked[0].message, deps.switch.loads], ["Resume a session matching 'parser'", [NEWER.ref.path]]);
  });

  it("gives each option its number of the list, the columns aligned", async () => {
    // Arrange
    const deps = panelDeps(SEARCHED_AMONG_TWELVE, null);

    // Act
    await runResume(deps, "parser");

    // Assert
    const labels = deps.chooser.asked[0].options.map((o) => o.label);
    deepStrictEqual([labels[0], labels[1], labels.at(-1)], SEARCH_LABELS);
  });

  it("says its question is about the 50 newest when there are more", async () => {
    // Arrange
    const deps = panelDeps(manySessions(51), null);

    // Act
    await runResume(deps, "m");

    // Assert
    strictEqual(deps.chooser.asked[0].message, "Resume a session among the 50 newest matching 'm'");
  });

  it("says nothing matches among the 50 newest when there are more", async () => {
    // Arrange
    const deps = resumeDeps(manySessions(51));

    // Act
    const view = await runResume(deps, "lexer");

    // Assert
    strictEqual(view.text, "no saved session matches 'lexer' among the 50 newest (/resume shows them).");
  });

  it("says no session has that number nor id, whatever their count", async () => {
    // Arrange
    const deps = resumeDeps(manySessions(51));

    // Act
    const view = await runResume(deps, "404");

    // Assert
    strictEqual(view.text, "no saved session matches '404' (/resume shows them).");
  });

  it("lists the matches among the 50 newest when there are more", async () => {
    // Arrange
    const deps = resumeDeps(manySessions(51));

    // Act
    const view = await runResume(deps, "m");

    // Assert
    deepStrictEqual(view.lines, ["50 saved sessions match 'm' among the 50 newest, newest first (40 older not shown: add a word to narrow it)."]);
  });

  it("keeps its question within 80 columns", async () => {
    // Arrange
    const deps = panelDeps([LONG_SESSION, { ...LONG_SESSION, ref: OLDER.ref }], null);

    // Act
    await runResume(deps, "word ".repeat(30));

    // Assert
    strictEqual(deps.chooser.asked[0].message, `Resume a session matching '${"word ".repeat(10).trim()}…`);
  });

  it("lists those that match on a console without panels, and loads none", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    const view = await runResume(deps, "parser");

    // Assert
    deepStrictEqual([deps.switch.loads, view],
      [[], { lines: ["2 saved sessions match 'parser', newest first."], table: TWO_SESSIONS_TABLE, text: HOW_TO_RESUME }]);
  });

  it("numbers a listed match by its place among all the sessions", async () => {
    // Arrange
    const deps = resumeDeps(SEARCHED_AMONG_TWELVE);

    // Act
    const view = await runResume(deps, "parser");

    // Assert
    deepStrictEqual((view.table as SessionRow[]).map((row) => row.n), ["1", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
  });

  it("says how many matches the list leaves out", async () => {
    // Arrange
    const deps = resumeDeps(manySessions(SHOWN_SESSIONS + 3));

    // Act
    const view = await runResume(deps, "m");

    // Assert
    deepStrictEqual(view.lines, ["13 saved sessions match 'm', newest first (3 older not shown: add a word to narrow it)."]);
  });
});

describe("/resume <n | id> — the load in place (Orkeon #227)", () => {
  it("archives the session of now beside its own file, then loads the chosen one, and shows where it stopped", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    const view = await runResume(deps, "aaa");

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads, view.text], [[undefined, ARCHIVE], [OLDER.ref.path], LOADED_OLDER]);
  });

  it("never writes over an archive left in the same second", async () => {
    // Arrange
    const left = { ...NEWER, ref: { ...NEWER.ref, path: ARCHIVE } };
    const deps = resumeDeps([left, OLDER]);

    // Act
    await runResume(deps, "aaa");

    // Assert
    deepStrictEqual(deps.switch.saves, [undefined, "/sessions/proj-1a2b3c/20261024T100001Z-archived.json"]);
  });

  it("archives nothing of a session without a message, and does not say it is kept", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.session.messages = [];

    // Act
    const view = await runResume(deps, "aaa");

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads, view.text], [[], [OLDER.ref.path], LOADED_OLDER_FROM_EMPTY]);
  });

  it("archives a session whose buffer cannot be read", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.session.failure = new Error("no session tools");

    // Act
    await runResume(deps, "aaa");

    // Assert
    deepStrictEqual(deps.switch.saves, [undefined, ARCHIVE]);
  });

  it("cuts the long turns it shows", async () => {
    // Arrange
    const deps = resumeDeps([LONG_SESSION]);

    // Act
    const view = await runResume(deps, "1");

    // Assert
    strictEqual(view.text, LONG_LOADED);
  });

  it("remembers the id it loaded in the loaded session's state", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    await runResume(deps, "1");

    // Assert
    strictEqual(deps.session.state.get(LOADED_SESSION_STATE_KEY), "bbb");
  });

  it("says the session is unchanged when the load is refused, the archive kept", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.switch.loadFailure = new Error("session.load: not a session file\nat Facade");

    // Act
    const view = await runResume(deps, "aaa");

    // Assert
    strictEqual(view.text,
      `could not resume "why does the parser fail?": session.load: not a session file. This session is unchanged; its archive ${ARCHIVE} stays.`);
  });

  it("loads nothing when the archive cannot be written", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.switch.saveFailure = new Error("session.save: /sessions is read-only");

    // Act
    const view = await runResume(deps, "aaa");

    // Assert
    deepStrictEqual([deps.switch.loads, view.text], [[], 'could not resume "why does the parser fail?": session.save: /sessions is read-only. This session is unchanged.']);
  });

  it("says how to switch when the host does not persist the session", async () => {
    // Arrange
    const deps = { ...resumeDeps(), switch: undefined };

    // Act
    const view = await runResume(deps, "aaa");

    // Assert
    strictEqual(view.text, NO_SWITCH);
  });

  it("refuses an unknown choice without touching the session", async () => {
    // Arrange
    const deps = resumeDeps();

    // Act
    const view = await runResume(deps, "zzz");

    // Assert
    deepStrictEqual([deps.switch.saves, view.text], [[], "no saved session matches 'zzz' (/resume shows them)."]);
  });

  it("says there is nothing to load when the project has no saved session", async () => {
    // Arrange
    const deps = resumeDeps([]);

    // Act
    const view = await runResume(deps, "1");

    // Assert
    strictEqual(view.text, "no saved session to load: this project has none yet.");
  });

  it("says the history is not mounted when one is asked for", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.history.sessions = null;

    // Act
    const view = await runResume(deps, "1");

    // Assert
    strictEqual(view.text, "no saved session to load: the session history is not mounted (start the REPL with orkeon-code).");
  });
});

describe("/resume — while a turn writes the conversation", () => {
  for (const c of BUSY_CASES) {
    it(`loads nothing while ${c.name}`, async () => {
      // Arrange
      const deps = resumeDeps();
      deps.activity.looks = [c.writer];

      // Act
      const view = await runResume(deps, "aaa");

      // Assert
      deepStrictEqual([deps.switch.saves, deps.switch.loads, view.text], [[], [], c.text]);
    });
  }

  it("lists the sessions meanwhile, without a panel", async () => {
    // Arrange
    const deps = panelDeps();
    deps.activity.looks = [RUNNING_TURN];

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([deps.chooser.asked, view.lines, view.table], [[], [TURN_RUNS, ...TWO_SESSIONS_LINES], TWO_SESSIONS_TABLE]);
  });

  it("lists the sessions that match meanwhile, without a panel", async () => {
    // Arrange
    const deps = panelDeps();
    deps.activity.looks = [RUNNING_TURN];

    // Act
    const view = await runResume(deps, "parser");

    // Assert
    deepStrictEqual([deps.chooser.asked, view.lines], [[], [TURN_RUNS, "2 saved sessions match 'parser', newest first."]]);
  });

  it("loads nothing when a turn started while the panel was open", async () => {
    // Arrange
    const deps = panelDeps(TWO_SESSIONS, OLDER.ref.path);
    deps.activity.looks = [null, RUNNING_TURN];

    // Act
    const view = await runResume(deps);

    // Assert
    deepStrictEqual([deps.switch.saves, deps.switch.loads, view.text], [[], [], TURN_RUNS]);
  });
});

describe("/resume — the last turns of this session", () => {
  it("says the buffer is empty", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.session.messages = [];

    // Act
    const view = await runResume(deps);

    // Assert
    strictEqual(view.text, "this session's buffer is empty.");
  });

  it("ends with the buffer's last three turns", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.session.messages = [1, 2, 3, 4].map((i) => ({ role: "user", content: `turn ${i}` }));

    // Act
    const view = await runResume(deps);

    // Assert
    strictEqual(view.text, "this session: 4 message(s) in the buffer. Last turns:\n  user: turn 2\n  user: turn 3\n  user: turn 4");
  });

  it("reads an empty buffer when the session store fails", async () => {
    // Arrange
    const deps = resumeDeps();
    deps.session.failure = new Error("no session tools");

    // Act
    const view = await runResume(deps);

    // Assert
    strictEqual(view.text, "this session's buffer is empty.");
  });
});
