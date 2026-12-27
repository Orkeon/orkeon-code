// The thinking level of a turn whose act the routing picked a level for. Run:
//   node --test tests/shared/domain/agent-policy/behavior-flags.routed-effort.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { DEFAULT_BEHAVIOR_FLAGS, withRoutedEffort } from "../../../../src/shared/domain/agent-policy/behavior-flags.ts";
import { ROUTED_EFFORT_FLAG_CASES } from "./behavior-flags.routed-effort.fixtures.ts";

describe("withRoutedEffort", () => {
  for (const c of ROUTED_EFFORT_FLAG_CASES) {
    it(c.name, () => {
      // Arrange
      const flags = { ...DEFAULT_BEHAVIOR_FLAGS, effort: "high" as const, thinking: c.inPlace };

      // Act
      const routed = withRoutedEffort(flags, c.picked);

      // Assert
      deepStrictEqual([routed.thinking, routed.effort], [c.thinking, "high"]);
    });
  }
});
