// The keys of a tool's input as the runtime reads them. Run:
//   node --test tests/shared/domain/agent-policy/tool-input.test.ts
import { describe, it } from "node:test";
import { strictEqual } from "node:assert";

import { ambiguousInputKey, ruledInputKey } from "../../../../src/shared/domain/agent-policy/tool-input.ts";
import { AMBIGUOUS_KEY_CASES, RULED_KEY_CASES } from "./tool-input.fixtures.ts";

describe("ambiguousInputKey", () => {
  for (const c of AMBIGUOUS_KEY_CASES) {
    it(c.name, () => {
      // Arrange
      const { input, names } = c;

      // Act
      const key = ambiguousInputKey(input, names);

      // Assert
      strictEqual(key, c.key);
    });
  }
});

describe("ruledInputKey", () => {
  for (const c of RULED_KEY_CASES) {
    it(c.name, () => {
      // Arrange
      const { rules, tool, input } = c;

      // Act
      const key = ruledInputKey(rules, tool, input);

      // Assert
      strictEqual(key, c.key);
    });
  }
});
