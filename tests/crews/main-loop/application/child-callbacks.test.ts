// The callbacks of every child act of the turn: no key spelling escapes a session rule or a path list, and the writer
// keeps to its target. Run:
//   node --test tests/crews/main-loop/application/child-callbacks.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { childCallbacks } from "../../../../src/crews/main-loop/application/child-callbacks.ts";
import { ambiguousArgument } from "../../../../src/shared/domain/agent-policy/prompts.ts";
import { assertDenied } from "./child-callbacks.assertions.ts";
import { CHILD_KINDS, CRAFTED_KEY_CALLS, MEMORY_DIR, PLAIN_READ, SECRETS_RULES, WRITER_TARGET } from "./child-callbacks.fixtures.ts";

describe("childCallbacks", () => {
  for (const child of CHILD_KINDS) {
    for (const c of CRAFTED_KEY_CALLS) {
      it(`${c.name}, in the ${child.kind}'s act`, async () => {
        // Arrange
        const act = childCallbacks(async () => MEMORY_DIR, SECRETS_RULES, child.target).forAct("plan", true);

        // Act
        const verdict = await act.onToolCall(c.call);

        // Assert
        deepStrictEqual(verdict, { deny: ambiguousArgument(c.call.name, c.key) });
      });
    }

    it(`lets a read spelled as the tool names its path through, in the ${child.kind}'s act`, async () => {
      // Arrange
      const act = childCallbacks(async () => MEMORY_DIR, SECRETS_RULES, child.target).forAct("plan", true);

      // Act
      const verdict = await act.onToolCall(PLAIN_READ);

      // Assert
      strictEqual(verdict, "allow");
    });
  }

  it("lets a write of the writer's target through", async () => {
    // Arrange
    const act = childCallbacks(async () => MEMORY_DIR, [], WRITER_TARGET).forAct("acceptEdits", true);

    // Act
    const verdict = await act.onToolCall({ name: "file_write", input: { path: "docs/report.md", content: "x" } });

    // Assert
    strictEqual(verdict, "allow");
  });

  it("denies a write of another file in the writer's act, naming the target", async () => {
    // Arrange
    const act = childCallbacks(async () => MEMORY_DIR, [], WRITER_TARGET).forAct("acceptEdits", true);

    // Act
    const verdict = await act.onToolCall({ name: "file_write", input: { path: "src/app.ts", content: "x" } });

    // Assert
    assertDenied(verdict, [WRITER_TARGET]);
  });

  it("denies a writer's target under the shared memory's entries", async () => {
    // Arrange
    const target = `/workspace/${MEMORY_DIR}/entries/x.md`;
    const act = childCallbacks(async () => MEMORY_DIR, [], target).forAct("acceptEdits", true);

    // Act
    const verdict = await act.onToolCall({ name: "file_write", input: { path: target, content: "x" } });

    // Assert
    assertDenied(verdict, []);
  });
});
