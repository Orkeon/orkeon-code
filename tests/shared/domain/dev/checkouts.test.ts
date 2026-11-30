// The checkouts of the opened folder (ADR 0054). Run:
//   node --test tests/shared/domain/dev/checkouts.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { WORKSPACE_ROOT, relativeToRoot, repoOfPath, repositoryNames } from "../../../../src/shared/domain/dev/checkouts.ts";
import { RELATIVE_CASES, REPO_OF_PATH_CASES, TWO_REPOSITORIES } from "./checkouts.fixtures.ts";

describe("repoOfPath", () => {
  for (const c of REPO_OF_PATH_CASES) {
    it(c.name, () => {
      // Arrange
      const { roots, path } = c;

      // Act
      const root = repoOfPath(roots, path);

      // Assert
      deepStrictEqual(root, c.expected);
    });
  }
});

describe("relativeToRoot", () => {
  for (const c of RELATIVE_CASES) {
    it(c.name, () => {
      // Arrange
      const { root, path } = c;

      // Act
      const relative = relativeToRoot(root, path);

      // Assert
      strictEqual(relative, c.expected);
    });
  }
});

describe("repositoryNames", () => {
  it("names no repository when the opened folder is the one checkout", () => {
    // Arrange
    const checkouts = { kind: "single" as const, roots: [WORKSPACE_ROOT] as [typeof WORKSPACE_ROOT] };

    // Act
    const names = repositoryNames(checkouts);

    // Assert
    deepStrictEqual(names, []);
  });

  it("names each repository of a parent folder", () => {
    // Arrange
    const checkouts = { kind: "multi" as const, roots: TWO_REPOSITORIES };

    // Act
    const names = repositoryNames(checkouts);

    // Assert
    deepStrictEqual(names, ["app", "lib"]);
  });
});
