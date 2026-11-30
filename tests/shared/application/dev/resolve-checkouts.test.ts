// Which checkouts the opened folder holds (ADR 0054). Run:
//   node --test tests/shared/application/dev/resolve-checkouts.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { gitToplevelOf, resolveCheckouts } from "../../../../src/shared/application/dev/resolve-checkouts.ts";
import { noRepositoryInSubfolders, runFromCheckout } from "../../../../src/shared/application/dev/messages.ts";
import { WORKSPACE_ROOT, subfolderRoot } from "../../../../src/shared/domain/dev/checkouts.ts";
import { openedFolder, parentOf } from "../../../support/fixtures/opened-folders.ts";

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
});
