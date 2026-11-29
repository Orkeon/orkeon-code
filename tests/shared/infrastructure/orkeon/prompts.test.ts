// The descriptions the Orkeon adapters hand to the model. Run:
//   node --test tests/shared/infrastructure/orkeon/prompts.test.ts
import { describe, it } from "node:test";
import { match } from "node:assert";

import {
  EXPLORE_EXCLUDED, EXPLORE_EXPECT, EXPLORE_LABEL, EXPLORE_PARALLEL_DESCRIPTION, EXPLORE_PATHS, EXPLORE_QUESTION,
} from "../../../../src/shared/infrastructure/orkeon/prompts.ts";
import { EXPLORE_FIELD_RULES, EXPLORE_PARALLEL_RULES } from "./prompts.fixtures.ts";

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

describe("the explore_parallel brief fields", () => {
  const fields = [EXPLORE_QUESTION, EXPLORE_PATHS, EXPLORE_EXCLUDED, EXPLORE_EXPECT, EXPLORE_LABEL];
  for (const [i, rule] of EXPLORE_FIELD_RULES.entries()) {
    it(`states the rule: ${rule.name}`, () => {
      // Arrange
      const marker = rule.marker;

      // Act
      const description = fields[i];

      // Assert
      match(description, marker);
    });
  }
});
