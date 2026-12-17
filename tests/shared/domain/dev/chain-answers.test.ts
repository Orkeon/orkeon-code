// What the crews of a batch's chain answer, read. Run:
//   node --test tests/shared/domain/dev/chain-answers.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { parseChainAnswer, validAuditOf } from "../../../../src/shared/domain/dev/chain-answers.ts";
import { ANSWER_CASES, AUDIT_CASES } from "./chain-answers.fixtures.ts";

describe("parseChainAnswer", () => {
  for (const c of ANSWER_CASES) {
    it(c.name, () => {
      // Arrange
      const { payload } = c;

      // Act
      const answer = parseChainAnswer(payload);

      // Assert
      deepStrictEqual(answer, c.expected);
    });
  }
});

describe("validAuditOf", () => {
  for (const c of AUDIT_CASES) {
    it(c.name, () => {
      // Arrange
      const { text } = c;

      // Act
      const valid = validAuditOf(text);

      // Assert
      deepStrictEqual(valid, c.expected);
    });
  }
});
