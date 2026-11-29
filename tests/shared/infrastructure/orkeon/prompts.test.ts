// The descriptions the Orkeon adapters hand to the model. Run:
//   node --test tests/shared/infrastructure/orkeon/prompts.test.ts
import { describe, it } from "node:test";
import { match } from "node:assert";

import { EXPLORE_PARALLEL_DESCRIPTION } from "../../../../src/shared/infrastructure/orkeon/prompts.ts";
import { EXPLORE_PARALLEL_RULES } from "./prompts.fixtures.ts";

describe("EXPLORE_PARALLEL_DESCRIPTION", () => {
  for (const rule of EXPLORE_PARALLEL_RULES) {
    it(`states the rule: ${rule.name}`, () => {
      // Arrange
      const marker = rule.marker;

      // Act
      const description = EXPLORE_PARALLEL_DESCRIPTION;

      // Assert
      match(description, marker);
    });
  }
});
