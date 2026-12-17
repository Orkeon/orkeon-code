// The SessionHistory adapter over FakeFiles: the sessions the launcher kept and the ones /resume left. Run:
//   node --test tests/shared/infrastructure/orkeon/session-history.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, rejects, strictEqual } from "node:assert";

import { createSessionHistory } from "../../../../src/shared/infrastructure/orkeon/session-history.ts";
import { LIST_CASES, ONE_ARCHIVE, ONE_SAVED, ONE_SAVED_REF, THREE_VERSIONS, filesHolding } from "./session-history.fixtures.ts";

describe("the saved sessions listed", () => {
  for (const c of LIST_CASES) {
    it(c.name, async () => {
      // Arrange
      const history = createSessionHistory(filesHolding(c.files));

      // Act
      const refs = await history.list();

      // Assert
      deepStrictEqual(refs?.map((ref) => [ref.path, ref.id]), c.listed);
    });
  }

  it("take one read of each file", async () => {
    // Arrange
    const files = filesHolding(THREE_VERSIONS);

    // Act
    await createSessionHistory(files).list();

    // Assert
    deepStrictEqual([...files.reads].sort(), Object.keys(THREE_VERSIONS).sort());
  });

  it("are dated by their file's name", async () => {
    // Arrange
    const history = createSessionHistory(filesHolding(ONE_SAVED));

    // Act
    const refs = await history.list();

    // Assert
    deepStrictEqual(refs, [ONE_SAVED_REF]);
  });

  it("are null when neither the history nor /sessions is mounted", async () => {
    // Arrange
    const files = filesHolding({});
    files.listFailure = new Error("no mount");

    // Act
    const refs = await createSessionHistory(files).list();

    // Assert
    strictEqual(refs, null);
  });

  it("are the history's alone when /sessions cannot be listed", async () => {
    // Arrange
    const files = filesHolding(ONE_SAVED);
    files.listErrors.set("/sessions", new Error("no mount"));

    // Act
    const refs = await createSessionHistory(files).list();

    // Assert
    deepStrictEqual(refs, [ONE_SAVED_REF]);
  });

  it("are the ones left in this REPL when the history is not mounted", async () => {
    // Arrange
    const files = filesHolding(ONE_ARCHIVE);
    files.listErrors.set("/session-history", new Error("no mount"));

    // Act
    const refs = await createSessionHistory(files).list();

    // Assert
    deepStrictEqual(refs?.map((ref) => ref.id), ["aaa"]);
  });
});

describe("a saved session read", () => {
  it("gives its title and its messages, the roles in lower case", async () => {
    // Arrange
    const history = createSessionHistory(filesHolding(ONE_SAVED));

    // Act
    const saved = await history.read(ONE_SAVED_REF);

    // Assert
    deepStrictEqual(saved, { title: "Parser work", messages: [{ role: "user", content: "fix" }, { role: "assistant", content: "Done." }] });
  });

  it("rejects a file that holds no conversation", async () => {
    // Arrange
    const history = createSessionHistory(filesHolding({ [ONE_SAVED_REF.path]: "{}" }));

    // Act
    const read = history.read(ONE_SAVED_REF);

    // Assert
    await rejects(read, /20261022T080000Z-aaa\.json is not a saved session/);
  });
});
