// The writer's one act on the brief a spawn_agent call hands it, over a FakeLlm, and the callbacks of that act. Run:
//   node --test tests/crews/main-loop/application/run-writer.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, rejects, strictEqual } from "node:assert";

import { runWriter, writerCallbacks } from "../../../../src/crews/main-loop/application/run-writer.ts";
import { WRITER_SYSTEM } from "../../../../src/crews/main-loop/application/prompts.ts";
import { WRITER_CUT_SHORT } from "../../../../src/crews/main-loop/application/messages.ts";
import { budgetExhaustedAnswer, iterationsExhausted } from "../../../../src/shared/domain/llm-failure.ts";
import { FakeLlm } from "../../../support/doubles/fake-llm.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { FakeActRoute } from "../../../support/doubles/fake-act-route.ts";
import { windowsHost } from "../../../support/fixtures/host-context.ts";
import {
  MEMORY_DIR, REFUSED_WRITER_BRIEFS, WRITER_BRIEF, WRITER_ITERATIONS_NOTICE, WRITER_OUT_OF_ITERATIONS, WRITER_RULE_MARKERS,
  WRITER_TARGET, WINDOWS_TARGET_BRIEF,
} from "./run-writer.fixtures.ts";

describe("runWriter", () => {
  it("acts once on the trimmed brief in acceptEdits, with its system message and its cap", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["wrote docs/report.md: two sections, 40 lines"];

    // Act
    const summary = await runWriter(WRITER_BRIEF, { llmFor: () => llm, log: new FakeLogger() });

    // Assert
    strictEqual(summary, "wrote docs/report.md: two sections, 40 lines");
    deepStrictEqual(llm.acts, [{
      prompt: WRITER_BRIEF.trim(),
      request: { system: WRITER_SYSTEM, permissionMode: "acceptEdits", maxIterations: 20 },
    }]);
  });

  it("builds the act's Llm for the target the brief names, resolved under /workspace", async () => {
    // Arrange
    const llm = new FakeLlm();
    const targets: string[] = [];

    // Act
    await runWriter(WRITER_BRIEF, { llmFor: (target) => { targets.push(target); return llm; }, log: new FakeLogger() });

    // Assert
    deepStrictEqual(targets, [WRITER_TARGET]);
  });

  for (const c of REFUSED_WRITER_BRIEFS) {
    it(`refuses ${c.name} before any model call`, async () => {
      // Arrange
      const llm = new FakeLlm();

      // Act
      const run = runWriter(c.input, { llmFor: () => llm, log: new FakeLogger() });

      // Assert
      await rejects(run, c.error);
      strictEqual(llm.acts.length, 0);
    });
  }

  it("asks its route once, under the writer's name, about the trimmed brief", async () => {
    // Arrange
    const llm = new FakeLlm();
    const route = new FakeActRoute();

    // Act
    await runWriter(WRITER_BRIEF, { llmFor: () => llm, log: new FakeLogger(), route: route.route });

    // Assert
    deepStrictEqual(route.asked, [{ crew: "writer", brief: WRITER_BRIEF.trim() }]);
  });
});

describe("runWriter, a target in the host's spelling", () => {
  it("builds the act's Llm for the virtual path of a target spelled on the host", async () => {
    // Arrange
    const llm = new FakeLlm();
    const targets: string[] = [];

    // Act
    await runWriter(WINDOWS_TARGET_BRIEF, {
      llmFor: (target) => { targets.push(target); return llm; }, log: new FakeLogger(), host: windowsHost,
    });

    // Assert
    deepStrictEqual(targets, ["/workspace/docs/r.md"]);
  });
});

describe("runWriter, an act that stops short", () => {
  it("returns the wrap-up of an act whose token budget ran out, under the line that says it is cut short", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [budgetExhaustedAnswer("the partial summary")];

    // Act
    const summary = await runWriter(WRITER_BRIEF, { llmFor: () => llm, log: new FakeLogger() });

    // Assert
    strictEqual(summary, `${WRITER_CUT_SHORT}\n\nthe partial summary`);
  });

  it("refuses an act that used its iterations without a summary, naming the target to read", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [iterationsExhausted(20, WRITER_ITERATIONS_NOTICE)];

    // Act
    const run = runWriter(WRITER_BRIEF, { llmFor: () => llm, log: new FakeLogger() });

    // Assert
    await rejects(run, WRITER_OUT_OF_ITERATIONS);
  });
});

describe("writerCallbacks", () => {
  it("lets a write of the target through", async () => {
    // Arrange
    const callbacks = writerCallbacks(WRITER_TARGET, async () => MEMORY_DIR).forAct("acceptEdits", true);

    // Act
    const verdict = await callbacks.onToolCall({ name: "file_write", input: { path: "docs/report.md", content: "x" } });

    // Assert
    strictEqual(verdict, "allow");
  });

  it("denies a write of another file, naming the target", async () => {
    // Arrange
    const callbacks = writerCallbacks(WRITER_TARGET, async () => MEMORY_DIR).forAct("acceptEdits", true);

    // Act
    const verdict = await callbacks.onToolCall({ name: "file_write", input: { path: "src/app.ts", content: "x" } });

    // Assert
    ok(typeof verdict === "object" && "deny" in verdict && verdict.deny.includes(WRITER_TARGET), JSON.stringify(verdict));
  });

  it("denies a target under the shared memory's entries", async () => {
    // Arrange
    const target = `/workspace/${MEMORY_DIR}/entries/x.md`;
    const callbacks = writerCallbacks(target, async () => MEMORY_DIR).forAct("acceptEdits", true);

    // Act
    const verdict = await callbacks.onToolCall({ name: "file_write", input: { path: target, content: "x" } });

    // Assert
    ok(typeof verdict === "object" && "deny" in verdict, JSON.stringify(verdict));
  });
});

describe("WRITER_SYSTEM", () => {
  for (const [rule, marker] of Object.entries(WRITER_RULE_MARKERS)) {
    it(`states the rule: ${rule}`, () => {
      // Arrange
      const expected = marker;

      // Act
      const found = WRITER_SYSTEM.includes(expected);

      // Assert
      ok(found, `the writer's system message is missing ${JSON.stringify(expected)}: ${WRITER_SYSTEM}`);
    });
  }
});
