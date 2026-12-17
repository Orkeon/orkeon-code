// The saved sessions as /resume shows them (commands/_lib/session/saved-sessions.ts) over FakeSessionHistory: what each
// one reads as, the ones a choice names, how old they read. Run:
//   node --test tests/commands/_lib/session/saved-sessions.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { CARRY_OUT_PLAN } from "../../../../src/commands/_lib/session/prompts.ts";
import { READ_SESSIONS, findSessions, readSessions, savedAge } from "../../../../src/commands/_lib/session/saved-sessions.ts";
import { FakeClock } from "../../../support/doubles/fake-clock.ts";
import { historyOf, manySessions, savedSession } from "../../../support/fixtures/saved-sessions.ts";
import { AGE_CASES, FIND_CASES, SEARCHED } from "./saved-sessions.fixtures.ts";

const AT = "2026-10-24T08:00:00Z";

describe("a saved session read", () => {
  it("says nothing was asked of one without a title nor a request", async () => {
    // Arrange
    const saved = savedSession("aaa", AT, "", [["note", "ls"]]);

    // Act
    const [session] = await readSessions(historyOf([saved]), [saved.ref]);

    // Assert
    strictEqual(session.heading, "(no request)");
  });

  it("takes the request an approved plan is carried out with for no request of the person", async () => {
    // Arrange
    const saved = savedSession("aaa", AT, "", [["user", "plan it"], ["assistant", "A plan."], ["user", CARRY_OUT_PLAN]]);

    // Act
    const [session] = await readSessions(historyOf([saved]), [saved.ref]);

    // Assert
    strictEqual(session.lastRequest, "plan it");
  });
});

describe("the sessions a choice names", () => {
  for (const c of FIND_CASES) {
    it(`finds ${c.name}`, async () => {
      // Arrange
      const refs = SEARCHED.map((s) => s.ref);

      // Act
      const found = await findSessions(historyOf(SEARCHED), refs, c.choice);

      // Assert
      deepStrictEqual(found.map((s) => s.ref.id), c.ids);
    });
  }

  for (const choice of [`id${READ_SESSIONS + 1}`, String(READ_SESSIONS + 1)]) {
    it(`finds by '${choice}' a session older than the ones searched`, async () => {
      // Arrange
      const sessions = manySessions(READ_SESSIONS + 1);

      // Act
      const found = await findSessions(historyOf(sessions), sessions.map((s) => s.ref), choice);

      // Assert
      deepStrictEqual(found.map((s) => s.ref.id), [`id${READ_SESSIONS + 1}`]);
    });
  }

  it("searches the words of the newest ones alone", async () => {
    // Arrange
    const sessions = manySessions(READ_SESSIONS + 1);

    // Act
    const found = await findSessions(historyOf(sessions), sessions.map((s) => s.ref), "m");

    // Assert
    strictEqual(found.length, READ_SESSIONS);
  });
});

describe("the age of a saved session", () => {
  for (const c of AGE_CASES) {
    it(`reads '${c.age}' for ${c.at}`, () => {
      // Arrange
      const clock = new FakeClock();

      // Act
      const age = savedAge(new Date(c.at), clock.now);

      // Assert
      strictEqual(age, c.age);
    });
  }
});
