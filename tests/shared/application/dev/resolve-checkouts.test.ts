// Which checkouts the opened folder holds (ADR 0054). Run:
//   node --test tests/shared/application/dev/resolve-checkouts.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { MAX_LISTED_ENTRIES, MAX_PROBED_FOLDERS, batchStepRefusal, gitToplevelOf, resolveCheckouts } from "../../../../src/shared/application/dev/resolve-checkouts.ts";
import { noRepositoryInSubfolders, runFromCheckout } from "../../../../src/shared/application/dev/messages.ts";
import { WORKSPACE_ROOT, subfolderRoot } from "../../../../src/shared/domain/dev/checkouts.ts";
import { openedFolder, parentOf } from "../../../support/fixtures/opened-folders.ts";
import { BATCH_STEP_CASES, MORE_THAN_PROBED, ODD_NAME, ODD_NAME_PROBE } from "./resolve-checkouts.fixtures.ts";
import { GIT_TOPLEVEL } from "../../../../src/shared/application/dev/resolve-work-folder.ts";

describe("resolveCheckouts", () => {
  it("gives the opened folder as the one checkout when git reports it as the top", async () => {
    // Arrange
    const { shell, files } = openedFolder("/workspace");

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(checkouts, { kind: "single", roots: [WORKSPACE_ROOT] });
  });

  it("refuses a folder inside a larger checkout", async () => {
    // Arrange
    const { shell, files } = openedFolder("/elsewhere");

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(checkouts, { refused: runFromCheckout("dev-spec", "/workspace", "/elsewhere") });
  });

  it("gives the subfolders that are repositories, by name, when the opened folder is none", async () => {
    // Arrange
    const { shell, files } = parentOf(["lib", "app"]);

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(checkouts, { kind: "multi", roots: [subfolderRoot("app"), subfolderRoot("lib")] });
  });

  it("never probes a hidden subfolder", async () => {
    // Arrange
    const { shell, files } = parentOf(["app"]);

    // Act
    await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(shell.commands.includes(gitToplevelOf(".orkeon")), false);
  });

  it("refuses a folder with no checkout in it nor under it", async () => {
    // Arrange
    const { shell, files } = parentOf([]);

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(checkouts, { refused: noRepositoryInSubfolders("dev-spec", "/workspace", "no work tree") });
  });

  it("refuses a folder whose git command the runtime refuses, as one with no checkout", async () => {
    // Arrange
    const { shell, files } = openedFolder("");
    shell.errors[GIT_TOPLEVEL] = new Error("shell refused");

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(checkouts, { refused: noRepositoryInSubfolders("dev-spec", "/workspace", "no work tree") });
  });

  it("lists more entries than it probes, since the runtime counts the files first", async () => {
    // Arrange
    const { shell, files } = parentOf(["app"]);

    // Act
    await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(files.listLimits, [MAX_LISTED_ENTRIES]);
  });

  it("probes the first subfolders by name, at most the cap, whatever order the runtime lists them in", async () => {
    // Arrange
    const { shell, files } = parentOf(MORE_THAN_PROBED, []);

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual("kind" in checkouts ? checkouts.roots.map((r) => r.name) : checkouts, MORE_THAN_PROBED.slice(0, MAX_PROBED_FOLDERS));
  });

  it("probes a subfolder named with a space and a quote through its name quoted for the shell", async () => {
    // Arrange
    const { shell, files } = parentOf([], []);
    files.folderListings.set("/workspace", [ODD_NAME]);
    shell.results[ODD_NAME_PROBE] = { stdout: `/workspace/${ODD_NAME}\n` };

    // Act
    const checkouts = await resolveCheckouts("dev-spec", shell, files);

    // Assert
    deepStrictEqual(checkouts, { kind: "multi", roots: [subfolderRoot(ODD_NAME)] });
  });
});

describe("batchStepRefusal", () => {
  for (const c of BATCH_STEP_CASES) {
    it(c.name, async () => {
      // Arrange
      const { shell, files } = c.folder();

      // Act
      const refusal = await batchStepRefusal("dev-implement", shell, files, c.code);

      // Assert
      strictEqual(refusal, c.expected);
    });
  }
});
