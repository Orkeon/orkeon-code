// /debug-tool-call (commands/_lib/project/debug-tool-call.ts): the tools listed, one called, over the fakes. Run:
//   node --test tests/commands/_lib/project/debug-tool-call.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { runDebugToolCall } from "../../../../src/commands/_lib/project/debug-tool-call.ts";
import { assertMentions } from "../../../support/assertions/text.ts";
import { debugDeps, NOT_CALLED } from "./debug-tool-call.fixtures.ts";

describe("/debug-tool-call — runDebugToolCall", () => {
  for (const c of NOT_CALLED) {
    it(c.name, async () => {
      // Arrange
      const deps = debugDeps();

      // Act
      const view = await runDebugToolCall(c.tokens, deps);

      // Assert
      assertMentions(view.text ?? "", [c.says]);
      deepStrictEqual(deps.catalogue.calls, []);
    });
  }

  it("calls the tool under its registered name and prints its result as it is", async () => {
    // Arrange
    const deps = debugDeps();

    // Act
    const view = await runDebugToolCall(["GLOB", '{"pattern":', '"*.ts"}'], deps);

    // Assert
    deepStrictEqual(deps.catalogue.calls, [{ name: "glob", args: { pattern: "*.ts" } }]);
    deepStrictEqual(deps.printed, ['── glob ← {"pattern":"*.ts"} (5 ms)', JSON.stringify({ Files: ["a.ts"] }, null, 2)]);
    deepStrictEqual(view, {});
  });

  it("closes with a failing tool's whole message", async () => {
    // Arrange
    const deps = debugDeps();

    // Act
    const view = await runDebugToolCall(["file_read"], deps);

    // Assert
    deepStrictEqual(view, { text: "── file_read FAILED after 5 ms:\nfile_read failed\nno such file" });
    deepStrictEqual(deps.printed, []);
  });
});
