// A saved session (shared/domain/saved-session.ts): its file names, what it is recognised by, its versions. Run:
//   node --test tests/shared/domain/saved-session.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import {
  archivePath, archivedAt, describeSession, goesOnFrom, idInName, matchesSearch, parseSavedName, savedStamp,
} from "../../../src/shared/domain/saved-session.ts";
import {
  ARCHIVE_CASES, NAME_CASES, OUTLINE_CASES, SEARCHED_SESSION, SEARCH_CASES, VERSION_CASES,
} from "./saved-session.fixtures.ts";

const AT = new Date("2026-10-24T10:00:00.750Z");

describe("the name of a saved session's file", () => {
  for (const c of NAME_CASES) {
    it(c.name, () => {
      // Arrange
      const { file } = c;

      // Act
      const saved = parseSavedName(file);

      // Assert
      deepStrictEqual(saved, c.saved);
    });
  }

  for (const c of ARCHIVE_CASES) {
    it(c.name, () => {
      // Arrange
      const { file } = c;

      // Act
      const at = archivedAt(file);

      // Assert
      deepStrictEqual(at, c.at);
    });
  }

  it("carries the instant to the second", () => {
    // Arrange
    const at = AT;

    // Act
    const stamp = savedStamp(at);

    // Assert
    strictEqual(stamp, "20261024T100000Z");
  });

  it("holds an id with every other character replaced", () => {
    // Arrange
    const id = "my session/é.1_a-b";

    // Act
    const inName = idInName(id);

    // Assert
    strictEqual(inName, "my_session__.1_a-b");
  });
});

describe("the archive of the session left", () => {
  it("is beside the session's own file", () => {
    // Arrange
    const own = "/sessions/proj-1a2b3c/last.json";

    // Act
    const path = archivePath(own, AT, []);

    // Assert
    strictEqual(path, "/sessions/proj-1a2b3c/20261024T100000Z-archived.json");
  });

  it("never takes the path of another one left in the same second", () => {
    // Arrange
    const taken = ["/sessions/p/20261024T100000Z-archived.json", "/sessions/p/20261024T100001Z-archived.json"];

    // Act
    const path = archivePath("/sessions/p/last.json", AT, taken);

    // Assert
    strictEqual(path, "/sessions/p/20261024T100002Z-archived.json");
  });
});

describe("describeSession", () => {
  for (const c of OUTLINE_CASES) {
    it(`describes ${c.name}`, () => {
      // Arrange
      const { title, messages } = c;

      // Act
      const outline = describeSession(title, messages);

      // Assert
      deepStrictEqual(outline, c.outline);
    });
  }
});

describe("matchesSearch", () => {
  for (const c of SEARCH_CASES) {
    it(c.name, () => {
      // Arrange
      const session = SEARCHED_SESSION;

      // Act
      const found = matchesSearch(session, c.words);

      // Assert
      strictEqual(found, c.found);
    });
  }
});

describe("goesOnFrom", () => {
  for (const c of VERSION_CASES) {
    it(c.name, () => {
      // Arrange
      const { newer, older } = c;

      // Act
      const goesOn = goesOnFrom(newer, older);

      // Assert
      strictEqual(goesOn, c.goesOn);
    });
  }
});
