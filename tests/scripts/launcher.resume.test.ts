// The sessions of the launchers: archived under their own time without losing a turn, listed by what was asked in them,
// resumed by number, start of an id or words. The bash launcher runs here for real; its PowerShell twin runs the same
// cases where pwsh is installed. Run:
//   node --test tests/scripts/launcher.resume.test.ts
import { after, describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { PTY, removeScratch } from "./launcher.fixtures.ts";
import {
  BSD_DATE, COPIES, FULL_WIDTH, LABELS, LAUNCHERS, NO_FILE_TIME, NO_MATCH, ODD_STATE, ONE_MATCH, PROGRAM_OPENINGS, SEVERAL_MATCHES, SUBCOMMAND_WORDS,
  SUMMARY_TEXTS, TWO_SESSIONS_KEPT, TYPED, UNREADABLE_COPIES, heavyHistory, listed, manyCopies, oneUnreadable, openingsOf, resumeScene,
  sameSecondCopies, subcommandSession, summaryTextsOf, threeSessions, twoCopies, unreadableScene,
} from "./launcher.resume.fixtures.ts";
import { assertAsks, assertLabel, assertRefused, assertResumed } from "./launcher.resume.assertions.ts";
import { assertLacks, assertSays } from "./launcher.assertions.ts";

after(removeScratch);

for (const { name, shell, skip } of LAUNCHERS) {
  describe(`${name} archives a session under its own time`, { skip }, () => {
    it("names the history file after the time the session was saved, not the time of the start", () => {
      // Arrange
      const s = resumeScene(shell);
      s.last({ id: "abc123", at: "2026-12-05T06:07:08Z" });

      // Act
      const r = s.run([]);

      // Assert
      strictEqual(r.status, 0, r.stderr);
      deepStrictEqual(s.history(), ["20261205T060708Z-abc123.json"]);
    });

    it("keeps the newest by that time when the history is full", () => {
      // Arrange
      const s = resumeScene(shell);
      s.kept({ id: "middle", at: "2026-12-05T08:00:00Z" });
      s.archived("20261206T080000Z", { id: "newest", at: "2026-12-06T08:00:00Z" });
      s.last({ id: "oldest", at: "2026-12-04T08:00:00Z" });

      // Act
      const r = s.run([], { ORKEON_CODE_SESSIONS_KEEP: "2" });

      // Assert
      strictEqual(r.status, 0, r.stderr);
      deepStrictEqual(s.history(), ["20261205T080000Z-middle.json", "20261206T080000Z-newest.json"]);
    });

    for (const c of COPIES) {
      it(c.name, () => {
        // Arrange
        const s = resumeScene(shell);
        s.kept(c.kept);
        if (c.archived) s.archived("20261202T080000Z", c.archived);
        s.last(c.last);

        // Act
        const r = s.run([]);

        // Assert
        strictEqual(r.status, 0, r.stderr);
        deepStrictEqual(s.lengths(), c.stand);
      });
    }

    for (const c of UNREADABLE_COPIES) {
      it(`keeps both copies: ${c.name}`, () => {
        // Arrange
        const { s, names } = unreadableScene(shell, c);

        // Act
        const r = s.run([]);

        // Assert
        strictEqual(r.status, 0, r.stderr);
        deepStrictEqual(s.history(), names);
      });
    }

    it("replaces the copy of a session continued whose state holds keys that differ by case, and an empty one", () => {
      // Arrange
      const s = resumeScene(shell);
      s.kept({ id: "abc123", requests: ["one"], state: ODD_STATE });
      s.last({ id: "abc123", requests: ["one", "two"], state: ODD_STATE, at: "2026-12-02T08:00:00Z" });

      // Act
      const r = s.run([]);

      // Assert
      strictEqual(r.status, 0, r.stderr);
      deepStrictEqual(s.lengths(), { "20261202T080000Z-abc123.json": 2 });
    });

    it("keeps the newest sessions with at most 5 copies of each, a copy never counted as a session", () => {
      // Arrange
      const s = manyCopies(shell);

      // Act
      const r = s.run([], { ORKEON_CODE_SESSIONS_KEEP: "2" });

      // Assert
      strictEqual(r.status, 0, r.stderr);
      deepStrictEqual(s.history(), TWO_SESSIONS_KEPT);
    });
  });

  describe(`${name} --resume lists the sessions by what was asked`, { skip }, () => {
    for (const c of LABELS) {
      it(`shows ${c.name}`, () => {
        // Arrange
        const s = resumeScene(shell);
        s.kept({ id: "abc123", ...c.session });

        // Act
        const r = s.run(["--resume"]);

        // Assert
        assertLabel(r.stderr, c.label);
      });
    }

    it("shows a title of 60 characters whole", () => {
      // Arrange
      const s = resumeScene(shell);
      s.kept({ id: "abc123", title: FULL_WIDTH });

      // Act
      const r = s.run(["--resume"]);

      // Assert
      assertLabel(r.stderr, FULL_WIDTH);
    });

    it("puts on each line the number, the date, the messages and the start of the id, newest first", () => {
      // Arrange
      const s = threeSessions(shell);

      // Act
      const r = s.run(["--resume"]);

      // Assert
      deepStrictEqual(listed(r.stderr), [
        "  1  2026-12-03 18:30     1 message   deadbeef  Déjà vu",
        "  2  2026-12-02 08:05     3 messages  fade0000  Speed the Parser up",
        "  3  2026-12-01 08:00     1 message   1234abcd  Parser of strings",
      ]);
    });

    it("says which line is the earlier copy of a session listed above", () => {
      // Arrange
      const s = twoCopies(shell);

      // Act
      const r = s.run(["--resume"]);

      // Assert
      deepStrictEqual(listed(r.stderr).map((l) => l.slice(22)), ["    1 message   aaaa1111  one", "    3 messages  aaaa1111  one (earlier copy)"]);
    });

    it("shows and names a session whose state holds keys that differ by case", () => {
      // Arrange
      const s = resumeScene(shell);
      s.kept({ id: "abc123", title: "Odd keys", state: ODD_STATE });

      // Act
      const r = s.run(["--resume"]);

      // Assert
      assertLabel(r.stderr, "Odd keys");
    });

    it("says which session cannot be read", () => {
      // Arrange
      const s = oneUnreadable(shell);

      // Act
      const r = s.run(["--resume"]);

      // Assert
      deepStrictEqual(listed(r.stderr).map((l) => l.slice(48)), ["Whole", "(unreadable)"], r.stderr);
    });

    it("puts first the copy archived last in the same second", () => {
      // Arrange
      const s = sameSecondCopies(shell);

      // Act
      const r = s.run(["--resume"]);

      // Assert
      deepStrictEqual(listed(r.stderr).map((l) => l.slice(48)), ["Archived second", "Archived first (earlier copy)"], r.stderr);
    });

    it("orders the sessions of one second by the bytes of their names", () => {
      // Arrange
      const s = resumeScene(shell);
      s.kept({ id: "Bb" });
      s.kept({ id: "aa" });

      // Act
      const r = s.run(["--resume"]);

      // Assert
      deepStrictEqual(listed(r.stderr).map((l) => l.slice(38, 40)), ["aa", "Bb"], r.stderr);
    });

    it("never writes an escape character of a file name to the terminal", () => {
      // Arrange
      const s = resumeScene(shell);
      s.keptAs("\u001b[31mred.json", { id: "abc123" });

      // Act
      const r = s.run(["--resume"]);

      // Assert
      strictEqual(listed(r.stderr).length, 1, r.stderr);
      assertLacks(r.stderr, ["\u001b"]);
    });
  });

  describe(`${name} --resume takes a number, the start of an id or words`, { skip }, () => {
    for (const c of ONE_MATCH) {
      it(`resumes the one session of ${c.name}`, () => {
        // Arrange
        const s = threeSessions(shell);

        // Act
        const r = s.run(c.args);

        // Assert
        assertResumed(r, s.reloaded(), c.id);
      });
    }

    for (const c of SEVERAL_MATCHES) {
      it(`lists the sessions of ${c.name} under their numbers, without a terminal`, () => {
        // Arrange
        const s = threeSessions(shell);

        // Act
        const r = s.run(["--resume", c.choice]);

        // Assert
        assertAsks(r, c.numbers);
      });
    }

    for (const c of NO_MATCH) {
      it(`refuses ${c.name}`, () => {
        // Arrange
        const s = threeSessions(shell);

        // Act
        const r = s.run(["--resume", c.choice]);

        // Assert
        assertRefused(r, c.choice);
      });
    }

    it("takes the newer of two copies of a session for its id", () => {
      // Arrange
      const s = twoCopies(shell);

      // Act
      const r = s.run(["--resume", "aaaa1111"]);

      // Assert
      assertResumed(r, s.reloaded(), "aaaa1111bbbb2222");
      strictEqual(s.reloaded().Messages.length, 1);
    });

    it("takes the earlier copy of a session by its number", () => {
      // Arrange
      const s = twoCopies(shell);

      // Act
      const r = s.run(["--resume", "2"]);

      // Assert
      assertResumed(r, s.reloaded(), "aaaa1111bbbb2222");
      strictEqual(s.reloaded().Messages.length, 3);
    });

    it("says which session the words brought back", () => {
      // Arrange
      const s = threeSessions(shell);

      // Act
      const r = s.run(["--resume", "deadline"]);

      // Assert
      ok(r.stderr.includes("orkeon-code: resuming session 2, Speed the Parser up (2026-12-02 08:05)."), r.stderr);
    });

    for (const words of SUBCOMMAND_WORDS) {
      it(`searches ${words.join(" ")} rather than run a subcommand`, () => {
        // Arrange
        const s = subcommandSession(shell);

        // Act
        const r = s.run(["--resume", ...words]);

        // Assert
        assertResumed(r, s.reloaded(), "abc123");
      });
    }

    it("resumes nothing over a session that is there, and moves nothing", () => {
      // Arrange
      const s = threeSessions(shell);
      s.blockLast();

      // Act
      const r = s.run(["--resume", "1"]);

      // Assert
      strictEqual(r.status, 1, r.stderr);
      assertSays(r.stderr, ["nothing is resumed"]);
      deepStrictEqual([r.cwd, s.history().length], ["", 3]);
    });

    it("leaves a session that cannot be read where it is", () => {
      // Arrange
      const s = oneUnreadable(shell);

      // Act
      const r = s.run(["--resume", "broken"]);

      // Assert
      strictEqual(r.status, 1, r.stderr);
      assertSays(r.stderr.toLowerCase(), ["session 2 cannot be read"]);
      deepStrictEqual([r.cwd, s.history().length], ["", 2]);
    });
  });

  describe(`${name} and the requests the program writes`, () => {
    it("knows them by the openings of markers.ts", () => {
      // Arrange
      const expected = PROGRAM_OPENINGS;

      // Act
      const openings = openingsOf(name);

      // Assert
      deepStrictEqual(openings, expected);
    });

    it("knows the summary of compacted turns by the header and the label of markers.ts", () => {
      // Arrange
      const expected = SUMMARY_TEXTS;

      // Act
      const texts = summaryTextsOf(name);

      // Assert
      deepStrictEqual(texts, expected);
    });
  });
}

describe("orkeon-code --resume before --", () => {
  it("passes the words after -- to the REPL, never to the search", () => {
    // Arrange
    const s = threeSessions("bash");

    // Act
    const r = s.run(["--resume", "speed", "--", "parser"]);

    // Assert
    strictEqual(r.args.at(-1), "parser", r.stderr);
  });

  it("searches the words before -- alone", () => {
    // Arrange
    const s = threeSessions("bash");

    // Act
    const r = s.run(["--resume", "speed", "--", "strings"]);

    // Assert
    assertResumed(r, s.reloaded(), "fade000011112222");
  });
});

for (const { name, shell, skip } of LAUNCHERS) {
  describe(`${name} --resume in a terminal`, { skip: skip || (PTY ? false : "no util-linux script") }, () => {
    for (const c of TYPED) {
      it(`resumes ${c.name}`, () => {
        // Arrange
        const s = threeSessions(shell);

        // Act
        const r = s.run(c.args, {}, {}, c.typed);

        // Assert
        assertResumed(r, s.reloaded(), c.id);
      });
    }

    it("starts nothing when the terminal closes without an answer", () => {
      // Arrange
      const s = threeSessions(shell);

      // Act
      const r = s.run(["--resume"], {}, {}, "\u0004");

      // Assert
      deepStrictEqual([r.status, r.cwd, s.history().length], [2, "", 3], r.stdout);
    });
  });
}

describe("accents in the words of --resume", () => {
  it("orkeon-code.ps1 sets them aside, as the REPL does", { skip: LAUNCHERS[1].skip }, () => {
    // Arrange
    const s = threeSessions("pwsh");

    // Act
    const r = s.run(["--resume", "DEJA"]);

    // Assert
    assertResumed(r, s.reloaded(), "deadbeef33334444");
  });

  it("orkeon-code counts them", () => {
    // Arrange
    const s = threeSessions("bash");

    // Act
    const r = s.run(["--resume", "deja"]);

    // Assert
    assertRefused(r, "deja");
  });
});

describe("orkeon-code reads the time with the date of its platform", () => {
  it("names the history file after the session's time with the date of macOS", () => {
    // Arrange
    const s = resumeScene("bash");
    s.last({ id: "abc123", at: "2026-12-05T06:07:08Z" });

    // Act
    const r = s.run([], {}, BSD_DATE);

    // Assert
    strictEqual(r.status, 0, r.stderr);
    deepStrictEqual(s.history(), ["20261205T060708Z-abc123.json"]);
  });

  it("shows the local time with the date of macOS", () => {
    // Arrange
    const s = threeSessions("bash");

    // Act
    const r = s.run(["--resume"], { TZ: "XYZ-2" }, BSD_DATE);

    // Assert
    deepStrictEqual(listed(r.stderr).map((l) => l.slice(5, 21)), ["2026-12-03 20:30", "2026-12-02 10:05", "2026-12-01 10:00"]);
  });

  it("takes the time of the start when the file's cannot be read", () => {
    // Arrange
    const s = resumeScene("bash");
    s.last({ id: "abc123" });

    // Act
    const r = s.run([], {}, NO_FILE_TIME);

    // Assert
    strictEqual(r.status, 0, r.stderr);
    deepStrictEqual(s.history(), ["20261224T120000Z-abc123.json"]);
  });
});

describe("orkeon-code on a heavy history", () => {
  it("archives into 50 sessions of 300 KB and searches them within twenty seconds", () => {
    // Arrange
    const s = heavyHistory();
    const start = process.hrtime.bigint();

    // Act
    const r = s.run(["--resume", "question", "120"]);

    // Assert
    const seconds = Number(process.hrtime.bigint() - start) / 1e9;
    assertResumed(r, s.reloaded(), "heavy30");
    ok(seconds < 20, `${seconds} s`);
  });
});
