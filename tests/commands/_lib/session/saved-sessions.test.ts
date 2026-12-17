// The saved sessions /resume reads (commands/_lib/session/saved-sessions.ts) over FakeFiles: what each one is recognised
// by, the ones a choice names, how old they read. Run:
//   node --test tests/commands/_lib/session/saved-sessions.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { CARRY_OUT_PLAN } from "../../../../src/commands/_lib/session/prompts.ts";
import { READ_SESSIONS, findSessions, readSessions, savedAge } from "../../../../src/commands/_lib/session/saved-sessions.ts";
import { FakeClock } from "../../../support/doubles/fake-clock.ts";
import { filesWith, manySessions, savedFile } from "../../../support/fixtures/saved-sessions.ts";
import { AGE_CASES, FIND_CASES, HEADING_CASES, SEARCHED, SEARCHED_NAMES } from "./saved-sessions.fixtures.ts";

const NAME = "20261024T080000Z-aaa.json";

describe("the heading of a saved session", () => {
  for (const c of HEADING_CASES) {
    it(`is ${c.name}`, async () => {
      // Arrange
      const files = filesWith({ [NAME]: savedFile(null, c.messages) });

      // Act
      const [session] = await readSessions(files, [NAME]);

      // Assert
      strictEqual(session.heading, c.heading);
    });
  }

  it("is its title when it was renamed", async () => {
    // Arrange
    const files = filesWith({ [NAME]: savedFile("Parser work", [["user", "fix"]]) });

    // Act
    const [session] = await readSessions(files, [NAME]);

    // Assert
    strictEqual(session.heading, "Parser work");
  });
});

describe("the last request of a saved session", () => {
  it("is the last one typed, not the one the program writes after an approved plan", async () => {
    // Arrange
    const files = filesWith({ [NAME]: savedFile(null, [["user", "plan it"], ["assistant", "A plan."], ["user", CARRY_OUT_PLAN]]) });

    // Act
    const [session] = await readSessions(files, [NAME]);

    // Assert
    strictEqual(session.lastRequest, "plan it");
  });
});

describe("the sessions a choice names", () => {
  for (const c of FIND_CASES) {
    it(`finds ${c.name}`, async () => {
      // Arrange
      const files = filesWith(SEARCHED);

      // Act
      const found = await findSessions(files, SEARCHED_NAMES, c.choice);

      // Assert
      deepStrictEqual(found.map((s) => s.id), c.ids);
    });
  }

  it("finds by its id a session older than the ones read", async () => {
    // Arrange
    const sessions = manySessions(READ_SESSIONS + 1);
    const names = Object.keys(sessions).sort().reverse();

    // Act
    const found = await findSessions(filesWith(sessions), names, "id0");

    // Assert
    deepStrictEqual(found.map((s) => s.id), ["id0"]);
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
