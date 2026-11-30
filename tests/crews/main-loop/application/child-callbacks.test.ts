// The callbacks of every child act of the turn, and of the turn itself: no key spelling escapes a session rule or a
// path list, the writer keeps to its target, and the turn spawns no slot of a fan-out tool. Run:
//   node --test tests/crews/main-loop/application/child-callbacks.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { childCallbacks, turnCallbacks } from "../../../../src/crews/main-loop/application/child-callbacks.ts";
import { slotSpawnRefused, spawnRunning } from "../../../../src/crews/main-loop/application/messages.ts";
import { ownReadsReminder } from "../../../../src/crews/main-loop/application/prompts.ts";
import { OWN_READS_BEFORE_BRIEF } from "../../../../src/crews/main-loop/domain/own-reads.ts";
import { EXPLORER_SLOTS } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { ambiguousArgument } from "../../../../src/shared/domain/agent-policy/prompts.ts";
import { assertDenied } from "./child-callbacks.assertions.ts";
import {
  CHILD_KINDS, CRAFTED_KEY_CALLS, EXPLORER_SPAWN, FAN_OUT_CALL, MEMORY_DIR, PLAIN_READ, READ_RESULT, SECRETS_RULES, VERIFIER_SPAWN,
  WRITER_TARGET, resultsBefore,
} from "./child-callbacks.fixtures.ts";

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

describe("turnCallbacks", () => {
  it("refuses the turn's spawn_agent of a slot of a fan-out tool before the runtime spawns it", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("default", true);

    // Act
    const verdict = await act.onToolCall({ name: "spawn_agent", input: { agent: EXPLORER_SLOTS[0], input: "survey" } });

    // Assert
    deepStrictEqual(verdict, { deny: slotSpawnRefused(EXPLORER_SLOTS[0]) });
  });

  it("lets the turn's spawn_agent of the explorer itself through", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("default", true);

    // Act
    const verdict = await act.onToolCall({ name: "spawn_agent", input: { agent: "explorer", input: "survey" } });

    // Assert
    strictEqual(verdict, "allow");
  });

  it("refuses, as a child act does, a file_read whose Path a session rule would miss", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, SECRETS_RULES, true).forAct("default", true);

    // Act
    const verdict = await act.onToolCall({ name: "file_read", input: { Path: "/workspace/secrets/k" } });

    // Assert
    deepStrictEqual(verdict, { deny: ambiguousArgument("file_read", "Path") });
  });

  it("refuses a second spawn_agent of the explorer while the first one runs", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await act.onToolCall(EXPLORER_SPAWN);

    // Act
    const verdict = await act.onToolCall(EXPLORER_SPAWN);

    // Assert
    deepStrictEqual(verdict, { deny: spawnRunning("explorer") });
  });

  it("lets a spawn_agent of the explorer through once the first one returned", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await act.onToolCall(EXPLORER_SPAWN);
    await act.onToolResult(EXPLORER_SPAWN, "report");

    // Act
    const verdict = await act.onToolCall(EXPLORER_SPAWN);

    // Assert
    strictEqual(verdict, "allow");
  });

  it("lets a spawn_agent of another agent through while the explorer runs", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await act.onToolCall(EXPLORER_SPAWN);

    // Act
    const verdict = await act.onToolCall(VERIFIER_SPAWN);

    // Assert
    strictEqual(verdict, "allow");
  });

  it("lets the first spawn_agent of the explorer through in a new act", async () => {
    // Arrange
    const callbacks = turnCallbacks(async () => MEMORY_DIR, [], true);
    await callbacks.forAct("plan", true).onToolCall(EXPLORER_SPAWN);

    // Act
    const verdict = await callbacks.forAct("plan", true).onToolCall(EXPLORER_SPAWN);

    // Assert
    strictEqual(verdict, "allow");
  });

  it("adds nothing to the result of a read under the threshold", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await resultsBefore(act, PLAIN_READ, OWN_READS_BEFORE_BRIEF - 2);

    // Act
    const shown = await act.onToolResult(PLAIN_READ, READ_RESULT);

    // Assert
    strictEqual(shown, undefined);
  });

  it("adds the reminder to brief the rest to the result of the eighth read", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await resultsBefore(act, PLAIN_READ, OWN_READS_BEFORE_BRIEF - 1);

    // Act
    const shown = await act.onToolResult(PLAIN_READ, READ_RESULT);

    // Assert
    deepStrictEqual(shown, { context: `${READ_RESULT}\n\n${ownReadsReminder(OWN_READS_BEFORE_BRIEF, true)}` });
  });

  it("adds nothing to the result of a read past the eighth", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await resultsBefore(act, PLAIN_READ, OWN_READS_BEFORE_BRIEF);

    // Act
    const shown = await act.onToolResult(PLAIN_READ, READ_RESULT);

    // Assert
    strictEqual(shown, undefined);
  });

  it("does not count a fan-out call as one of the turn's reads", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], true).forAct("plan", true);
    await resultsBefore(act, FAN_OUT_CALL, OWN_READS_BEFORE_BRIEF - 1);

    // Act
    const shown = await act.onToolResult(FAN_OUT_CALL, READ_RESULT);

    // Assert
    strictEqual(shown, undefined);
  });

  it("counts the reads of a new act from zero", async () => {
    // Arrange
    const callbacks = turnCallbacks(async () => MEMORY_DIR, [], true);
    await resultsBefore(callbacks.forAct("plan", true), PLAIN_READ, OWN_READS_BEFORE_BRIEF - 1);
    const act = callbacks.forAct("plan", true);

    // Act
    const shown = await act.onToolResult(PLAIN_READ, READ_RESULT);

    // Assert
    strictEqual(shown, undefined);
  });

  it("reminds only to group the reads where the explorer is not offered", async () => {
    // Arrange
    const act = turnCallbacks(async () => MEMORY_DIR, [], false).forAct("plan", true);
    await resultsBefore(act, PLAIN_READ, OWN_READS_BEFORE_BRIEF - 1);

    // Act
    const shown = await act.onToolResult(PLAIN_READ, READ_RESULT);

    // Assert
    deepStrictEqual(shown, { context: `${READ_RESULT}\n\n${ownReadsReminder(OWN_READS_BEFORE_BRIEF, false)}` });
  });
});
