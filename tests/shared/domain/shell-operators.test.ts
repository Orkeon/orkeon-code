// The operators the shell tool refuses (shared/domain/shell-operators.ts). Run:
//   node --test tests/shared/domain/shell-operators.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { shellOperatorIn } from "../../../src/shared/domain/shell-operators.ts";
import { OPERATORS } from "./shell-operators.fixtures.ts";

describe("shellOperatorIn", () => {
  for (const [command, operator] of OPERATORS) {
    it(`finds the operators the shell tool refuses: ${command}`, () => {
      // Arrange
      const text = command;

      // Act
      const found = shellOperatorIn(text);

      // Assert
      strictEqual(found, operator);
    });
  }
});
