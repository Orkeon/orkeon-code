// The checkouts of the opened folder (ADR 0054). Run:
//   node --test tests/shared/domain/dev/checkouts.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { repositoryBuildOutputs } from "../../../../src/shared/domain/dev/checkouts.ts";
import { BUILD_OUTPUT_CASES } from "./checkouts.fixtures.ts";

describe("repositoryBuildOutputs", () => {
  for (const c of BUILD_OUTPUT_CASES) {
    it(c.name, () => {
      // Arrange
      const repositories = c.repositories;

      // Act
      const outputs = repositoryBuildOutputs(repositories);

      // Assert
      deepStrictEqual(outputs, c.outputs);
    });
  }
});
