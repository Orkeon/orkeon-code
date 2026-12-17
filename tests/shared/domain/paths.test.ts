// A path read by its text alone (shared/domain/paths.ts). Run:
//   node --test tests/shared/domain/paths.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { normalisePath } from "../../../src/shared/domain/paths.ts";
import { NORMALISED } from "./paths.fixtures.ts";

describe("normalisePath", () => {
  for (const [path, normal] of NORMALISED) {
    it(`normalises a path by its text: ${path}`, () => {
      // Arrange
      const text = path;

      // Act
      const normalised = normalisePath(text);

      // Assert
      strictEqual(normalised, normal);
    });
  }
});
