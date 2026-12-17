// The SessionActivity adapter over a FakeCommandsService served by a FakeServiceLocator. Run:
//   node --test tests/shared/infrastructure/orkeon/session-activity.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { createSessionActivity } from "../../../../src/shared/infrastructure/orkeon/session-activity.ts";
import { FakeServiceLocator } from "../../../support/doubles/fake-script-host.ts";
import { ACTIVITY_CASES, activityOver } from "./session-activity.fixtures.ts";

describe("createSessionActivity", () => {
  for (const c of ACTIVITY_CASES) {
    it(c.name, () => {
      // Arrange
      const activity = activityOver(c.instances);

      // Act
      const writer = activity.writer();

      // Assert
      deepStrictEqual(writer, c.writer);
    });
  }

  it("is at rest on a host without the commands service", () => {
    // Arrange
    const activity = createSessionActivity(new FakeServiceLocator());

    // Act
    const writer = activity.writer();

    // Assert
    strictEqual(writer, null);
  });
});
