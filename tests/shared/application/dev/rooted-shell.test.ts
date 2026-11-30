// A shell run in one checkout of the opened folder (ADR 0054). Run:
//   node --test tests/shared/application/dev/rooted-shell.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { FakeShell } from "../../../support/doubles/fake-shell.ts";
import { rootedShell } from "../../../../src/shared/application/dev/rooted-shell.ts";
import { WORKSPACE_ROOT, subfolderRoot } from "../../../../src/shared/domain/dev/checkouts.ts";

describe("rootedShell", () => {
  it("runs a command as given in the opened folder's own checkout", async () => {
    // Arrange
    const shell = new FakeShell();

    // Act
    await rootedShell(shell, WORKSPACE_ROOT).run("git status --short");

    // Assert
    deepStrictEqual(shell.commands, ["git status --short"]);
  });

  it("runs a command from a repository's subfolder, quoted", async () => {
    // Arrange
    const shell = new FakeShell();

    // Act
    await rootedShell(shell, subfolderRoot("it's")).run("git status --short");

    // Assert
    deepStrictEqual(shell.commands, ["cd -- 'it'\\''s' && git status --short"]);
  });

  it("passes the options on", async () => {
    // Arrange
    const shell = new FakeShell();

    // Act
    await rootedShell(shell, subfolderRoot("app")).run("make", { timeoutSeconds: 30 });

    // Assert
    deepStrictEqual(shell.calls, [{ command: "cd -- 'app' && make", options: { timeoutSeconds: 30 } }]);
  });
});
