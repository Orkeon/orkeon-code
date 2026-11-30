// The evidence a change brief stands on: which command may run (a narrow test command of the pack, or the CLI and
// plain words that stay in the checkout), and which run stops the step (a bug that does not fail or never ran, a
// failed measurement, a timeout).
// Run:  node --test tests/crews/dev-change/application/evidence.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { commandProblem, issueCommand, pickCommand, readOrigin, runStop } from "../../../../src/crews/dev-change/application/evidence.ts";
import { issueNamesNoRepository } from "../../../../src/crews/dev-change/application/messages.ts";
import { inSubfolder } from "../../../../src/shared/domain/git/close.ts";
import { FakeFiles } from "../../../support/doubles/fake-files.ts";
import { FakeLlm } from "../../../support/doubles/fake-llm.ts";
import { FakeShell } from "../../../support/doubles/fake-shell.ts";
import { ACCEPTED_COMMANDS, BUG_STOPS, ISSUE_12, ODD_ROOTS, ODD_TARGETS, ONE_CHECKOUT, PACK, REFUSED_COMMANDS, TWO_ROOTS, TWO_TARGETS, ran } from "./evidence.fixtures.ts";
import { assertSecondPromptMentions } from "./evidence.assertions.ts";
import { assertMentions } from "../../../support/assertions/text.ts";

describe("commandProblem", () => {
  for (const command of ACCEPTED_COMMANDS) {
    it(`accepts the CLI with plain words inside the checkout, and a narrow test command: ${command}`, () => {
      // Arrange
      const pack = PACK;

      // Act
      const problem = commandProblem(command, pack);

      // Assert
      strictEqual(problem, null);
    });
  }

  for (const c of REFUSED_COMMANDS) {
    it(`refuses ${c.name}`, () => {
      // Arrange
      const { command } = c;

      // Act
      const problem = commandProblem(command, PACK);

      // Assert
      ok(problem !== null, command);
    });
  }
});

describe("pickCommand", () => {
  it("tells the second attempt the whole parse error, on one line", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.extractions = [new Error('not JSON. Raw: {\n  "command":\n    "node'), { command: "node --test tests/a.test.ts" }];

    // Act
    await pickCommand("dev-change", llm, "bug", "", "the failing case", ONE_CHECKOUT);

    // Assert
    assertSecondPromptMentions(llm.extracts, 'the answer did not parse: not JSON. Raw: { "command": "node');
  });
});

describe("pickCommand — a folder of several repositories (ADR 0054)", () => {
  it("lists each repository's commands after its name, and asks the command to name its repository", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.extractions = [{ command: "app: node --test tests/a.test.ts" }];

    // Act
    await pickCommand("dev-change", llm, "bug", "", "the failing case", TWO_TARGETS);

    // Assert
    assertMentions(llm.extracts[0].prompt, [
      "start the command with the name of the one it runs in and a colon",
      "- app: node --test <Class>",
      "- lib: make test-one T=<Class>",
    ]);
  });

  it("runs the command in the repository it names, without the name", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.extractions = [{ command: "lib: make test-one T=Parser" }];

    // Act
    const picked = await pickCommand("dev-change", llm, "bug", "", "the failing case", TWO_TARGETS);

    // Assert
    deepStrictEqual(picked, { target: TWO_TARGETS[1], command: "make test-one T=Parser" });
  });

  it("asks again when the command names no repository", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.extractions = [{ command: "node --test tests/a.test.ts" }, { command: "app: node --test tests/a.test.ts" }];

    // Act
    await pickCommand("dev-change", llm, "bug", "", "the failing case", TWO_TARGETS);

    // Assert
    assertSecondPromptMentions(llm.extracts, "it names no repository: start it with one of app, lib and a colon");
  });

  it("takes a command that names none when the issue named the one repository", async () => {
    // Arrange
    const given = "node --test tests/a.test.ts";

    // Act
    const picked = await pickCommand("dev-change", new FakeLlm(), "bug", given, "the failing case", TWO_TARGETS.slice(0, 1));

    // Assert
    deepStrictEqual(picked, { target: TWO_TARGETS[0], command: given });
  });

  it("runs the command in a repository whose name starts with an underscore", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.extractions = [{ command: "_lib: make test-one T=Parser" }];

    // Act
    const picked = await pickCommand("dev-change", llm, "bug", "", "the failing case", ODD_TARGETS);

    // Assert
    deepStrictEqual(picked, { target: ODD_TARGETS[2], command: "make test-one T=Parser" });
  });

  it("runs the command in a repository named with a space, not in the one its name starts with", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.extractions = [{ command: "app x: node --test tests/a.test.ts" }];

    // Act
    const picked = await pickCommand("dev-change", llm, "bug", "", "the failing case", ODD_TARGETS);

    // Assert
    deepStrictEqual(picked, { target: ODD_TARGETS[1], command: "node --test tests/a.test.ts" });
  });
});

describe("readOrigin — an issue in a folder of several repositories (ADR 0054)", () => {
  it("refuses a bare #<n>, asking for the repository", async () => {
    // Arrange
    const shell = new FakeShell();

    // Act
    const origin = await readOrigin("dev-change", { shell, files: new FakeFiles() }, "#12", TWO_ROOTS);

    // Assert
    deepStrictEqual(origin, { refused: issueNamesNoRepository("dev-change", "12", ["app", "lib"]) });
  });

  it("reads <repository>#<n> by gh inside that repository", async () => {
    // Arrange
    const shell = new FakeShell();
    shell.results[inSubfolder("app", issueCommand("12"))] = { stdout: ISSUE_12 };

    // Act
    const origin = await readOrigin("dev-change", { shell, files: new FakeFiles() }, "app#12", TWO_ROOTS);

    // Assert
    deepStrictEqual(origin, { text: "#12 Crash on start\nhttps://x/12\n\nIt crashes.", from: "issue app#12", repository: "app" });
  });

  it("reads <owner>/<repo>#<n> by gh -R from the opened folder", async () => {
    // Arrange
    const shell = new FakeShell();
    shell.results[issueCommand("12", "acme/app")] = { stdout: ISSUE_12 };

    // Act
    const origin = await readOrigin("dev-change", { shell, files: new FakeFiles() }, "acme/app#12", TWO_ROOTS);

    // Assert
    deepStrictEqual(origin, { text: "#12 Crash on start\nhttps://x/12\n\nIt crashes.", from: "issue acme/app#12" });
  });

  it("reads <repository>#<n> for a repository named with a space", async () => {
    // Arrange
    const shell = new FakeShell();
    shell.results[inSubfolder("app x", issueCommand("12"))] = { stdout: ISSUE_12 };

    // Act
    const origin = await readOrigin("dev-change", { shell, files: new FakeFiles() }, "app x#12", ODD_ROOTS);

    // Assert
    deepStrictEqual(origin, { text: "#12 Crash on start\nhttps://x/12\n\nIt crashes.", from: "issue app x#12", repository: "app x" });
  });

  it("reads <owner>/<repo>#<n> by gh -R in one checkout", async () => {
    // Arrange
    const shell = new FakeShell();
    shell.results[issueCommand("12", "acme/app")] = { stdout: ISSUE_12 };

    // Act
    const origin = await readOrigin("dev-change", { shell, files: new FakeFiles() }, "acme/app#12");

    // Assert
    deepStrictEqual(origin, { text: "#12 Crash on start\nhttps://x/12\n\nIt crashes.", from: "issue acme/app#12" });
  });
});

describe("runStop", () => {
  it("a bug reproduces when its command ran and failed", () => {
    // Arrange
    const failed = ran({ exitCode: 1 });

    // Act
    const stop = runStop("dev-change", "bug", failed, "f");

    // Assert
    strictEqual(stop, null);
  });

  for (const c of BUG_STOPS) {
    it(`a bug does not reproduce on ${c.name}`, () => {
      // Arrange
      const { ran: run } = c;

      // Act
      const stop = runStop("dev-change", "bug", run, "f");

      // Assert
      ok(stop?.includes(c.says), stop ?? "no stop");
    });
  }

  it("a measurement stands when it exits 0", () => {
    // Arrange
    const passed = ran({ exitCode: 0 });

    // Act
    const stop = runStop("dev-change", "perf", passed, "f");

    // Assert
    strictEqual(stop, null);
  });

  it("a measurement that does not exit 0 stops the step", () => {
    // Arrange
    const failed = ran({ exitCode: 1 });

    // Act
    const stop = runStop("dev-change", "perf", failed, "f");

    // Assert
    ok(stop?.includes("measurement failed"));
  });
});
