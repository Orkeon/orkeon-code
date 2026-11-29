// The verifier's reply read as one verdict per claim, tolerant of how a model writes it. Run:
//   node --test tests/crews/main-loop/domain/verdict.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { parseVerdicts } from "../../../../src/crews/main-loop/domain/verdict.ts";
import { VERDICT_CASES } from "./verdict.fixtures.ts";

describe("parseVerdicts", () => {
  for (const c of VERDICT_CASES) {
    it(c.name, () => {
      // Arrange
      const { reply, claims } = c;

      // Act
      const verdicts = parseVerdicts(reply, claims);

      // Assert
      deepStrictEqual(verdicts, c.verdicts);
    });
  }
});
