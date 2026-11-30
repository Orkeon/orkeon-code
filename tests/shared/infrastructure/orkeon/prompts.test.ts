// The descriptions the Orkeon adapters hand to the model. Run:
//   node --test tests/shared/infrastructure/orkeon/prompts.test.ts
import { describe, it } from "node:test";
import { doesNotMatch, match } from "node:assert";

import {
  EXPLORE_EXCLUDED, EXPLORE_EXPECT, EXPLORE_LABEL, EXPLORE_PARALLEL_DESCRIPTION, EXPLORE_PATHS, EXPLORE_QUESTION,
  VERIFY_CLAIMS, VERIFY_CLAIMS_DESCRIPTION, VERIFY_CLAIM_ID, VERIFY_CLAIM_REFS, VERIFY_CLAIM_TEXT,
} from "../../../../src/shared/infrastructure/orkeon/prompts.ts";
import {
  EXPLORE_FIELD_RULES, EXPLORE_PARALLEL_RULES, RETIRED_EXPLORE_PARALLEL_RULES, RETIRED_VERIFY_CLAIMS_RULES,
  VERIFY_CLAIMS_RULES, VERIFY_FIELD_RULES,
} from "./prompts.fixtures.ts";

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

describe("EXPLORE_PARALLEL_DESCRIPTION, retired rules", () => {
  for (const rule of RETIRED_EXPLORE_PARALLEL_RULES) {
    it(`no longer states: ${rule.name}`, () => {
      // Arrange
      const marker = rule.marker;

      // Act
      const description = EXPLORE_PARALLEL_DESCRIPTION;

      // Assert
      doesNotMatch(description, marker);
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

describe("VERIFY_CLAIMS_DESCRIPTION", () => {
  for (const rule of VERIFY_CLAIMS_RULES) {
    it(`states the rule: ${rule.name}`, () => {
      // Arrange
      const marker = rule.marker;

      // Act
      const description = VERIFY_CLAIMS_DESCRIPTION;

      // Assert
      match(description, marker);
    });
  }
});

describe("VERIFY_CLAIMS_DESCRIPTION, retired rules", () => {
  for (const rule of RETIRED_VERIFY_CLAIMS_RULES) {
    it(`no longer states: ${rule.name}`, () => {
      // Arrange
      const marker = rule.marker;

      // Act
      const description = VERIFY_CLAIMS_DESCRIPTION;

      // Assert
      doesNotMatch(description, marker);
    });
  }
});

describe("the verify_claims claim fields", () => {
  const fields = [VERIFY_CLAIMS, VERIFY_CLAIM_ID, VERIFY_CLAIM_TEXT, VERIFY_CLAIM_REFS];
  for (const [i, rule] of VERIFY_FIELD_RULES.entries()) {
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
