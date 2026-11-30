// The change brief writer's prompt: one marker per rule of a question's form it states, so that no limit code checks
// is met first as a refusal. Run:  node --test tests/crews/dev-change/application/prompts.test.ts
import { describe, it } from "node:test";
import { ok } from "node:assert";

import { changePromptHead } from "../../../../src/crews/dev-change/application/prompts.ts";
import { QUESTION_MARKERS } from "./prompts.fixtures.ts";

describe("changePromptHead — the form of a question", () => {
  for (const [rule, marker] of QUESTION_MARKERS) {
    it(`says ${rule}`, () => {
      // Arrange
      const code = "map-cache";

      // Act
      const head = changePromptHead(code, "bug", "draft", [], [], []).join("\n");

      // Assert
      ok(head.includes(marker), marker);
    });
  }
});
