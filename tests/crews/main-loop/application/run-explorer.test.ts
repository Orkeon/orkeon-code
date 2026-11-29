// The explorer's one act on the brief a spawn_agent call hands it, over a FakeLlm. Run:
//   node --test tests/crews/main-loop/application/run-explorer.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, rejects, strictEqual } from "node:assert";

import { runExplorer, runExplorerChild } from "../../../../src/crews/main-loop/application/run-explorer.ts";
import { EXPLORE_KEY_PREFIX, fanOutInput } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { EXPLORE_PARALLEL_ACK } from "../../../../src/crews/main-loop/domain/prompts.ts";
import { FakeCrewMemory } from "../../../support/doubles/fake-crew-memory.ts";
import { assertFailureLeftInMemory } from "./run-explorer.assertions.ts";
import { EXPLORER_SYSTEM } from "../../../../src/crews/main-loop/application/prompts.ts";
import { EXPLORER_CUT_SHORT, EXPLORER_SLOT_REFUSAL } from "../../../../src/crews/main-loop/application/messages.ts";
import { budgetExhaustedAnswer, iterationsExhausted } from "../../../../src/shared/domain/llm-failure.ts";
import { FakeLlm } from "../../../support/doubles/fake-llm.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { FakeActRoute } from "../../../support/doubles/fake-act-route.ts";
import { FakeIssuedKeys } from "../../../support/doubles/fake-issued-keys.ts";
import { assertBefore, assertMentions, assertOmits } from "../../../support/assertions/text.ts";
import { CODE_INTEL_ROUTING_TEXT } from "../../../../src/shared/domain/prompts.ts";
import {
  EXPLORER_PROMPT_ORDER, EXPLORER_RULE_MARKERS, INDEX_AND_GREP_AS_EQUALS, ITERATIONS_NOTICE, OFFERED_ROUTING,
  KEY, OUT_OF_ITERATIONS, PLAIN_REQUEST, REFUSED_BRIEFS, ROUTED_ACTS, UNOFFERED_ROUTING, issuing,
} from "./run-explorer.fixtures.ts";

describe("runExplorer", () => {
  it("acts once on the trimmed brief in plan mode, with its system message and its cap", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];

    // Act
    const report = await runExplorer("  where is the shell built?  ", { llm, log: new FakeLogger() });

    // Assert
    strictEqual(report, "the report");
    deepStrictEqual(llm.acts, [{
      prompt: "where is the shell built?",
      request: { system: EXPLORER_SYSTEM, permissionMode: "plan", maxIterations: 30 },
    }]);
  });

  for (const c of REFUSED_BRIEFS) {
    it(`refuses ${c.name} before any model call`, async () => {
      // Arrange
      const llm = new FakeLlm();

      // Act
      const run = runExplorer(c.input, { llm, log: new FakeLogger() });

      // Assert
      await rejects(run, c.error);
      strictEqual(llm.acts.length, 0);
    });
  }
});

describe("runExplorer, a routed act", () => {
  it("asks its route once, under the explorer's name, about the trimmed brief", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const route = new FakeActRoute();

    // Act
    await runExplorer(" where is the shell built? ", { llm, log: new FakeLogger(), route: route.route });

    // Assert
    deepStrictEqual(route.asked, [{ crew: "explorer", brief: "where is the shell built?" }]);
  });

  for (const c of ROUTED_ACTS) {
    it(c.name, async () => {
      // Arrange
      const llm = new FakeLlm();
      llm.answers = ["the report"];

      // Act
      await runExplorer("where is the shell built?", { llm, log: new FakeLogger(), route: c.route });

      // Assert
      deepStrictEqual(llm.acts[0].request, { ...PLAIN_REQUEST, ...c.moved });
    });
  }
});

describe("runExplorer, an act that stops short", () => {
  it("returns the wrap-up of an act whose token budget ran out, under the line that says it is cut short", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [budgetExhaustedAnswer("the partial report")];

    // Act
    const report = await runExplorer("survey the crews", { llm, log: new FakeLogger() });

    // Assert
    strictEqual(report, `${EXPLORER_CUT_SHORT}\n\nthe partial report`);
  });

  it("refuses an act that used its iterations without a report, with a narrower brief to send", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [iterationsExhausted(30, ITERATIONS_NOTICE)];

    // Act
    const run = runExplorer("survey the crews", { llm, log: new FakeLogger() });

    // Assert
    await rejects(run, OUT_OF_ITERATIONS);
  });

  it("passes on any other failure of the act as it came", async () => {
    // Arrange
    const llm = new FakeLlm();
    const failure = new Error("provider unreachable");
    llm.answers = [failure];

    // Act
    const run = runExplorer("survey the crews", { llm, log: new FakeLogger() });

    // Assert
    await rejects(run, (error) => error === failure);
  });
});

describe("EXPLORER_SYSTEM", () => {
  for (const [rule, marker] of Object.entries(EXPLORER_RULE_MARKERS)) {
    it(`states the rule: ${rule}`, () => {
      // Arrange
      const expected = marker;

      // Act
      const found = EXPLORER_SYSTEM.includes(expected);

      // Assert
      ok(found, `the explorer's system message is missing ${JSON.stringify(expected)}: ${EXPLORER_SYSTEM}`);
    });
  }

  for (const c of EXPLORER_PROMPT_ORDER) {
    it(`puts ${JSON.stringify(c.first)} before ${JSON.stringify(c.then)}`, () => {
      // Arrange
      const { first, then } = c;

      // Act
      const system = EXPLORER_SYSTEM;

      // Assert
      assertBefore(system, first, then);
    });
  }

  it("no longer offers the code index and grep as equals", () => {
    // Arrange
    const equals = INDEX_AND_GREP_AS_EQUALS;

    // Act
    const system = EXPLORER_SYSTEM;

    // Assert
    assertOmits(system, [equals]);
  });

  for (const tool of OFFERED_ROUTING) {
    it(`holds the main loop's question-to-tool line of an offered tool: ${tool}`, () => {
      // Arrange
      const line = `- ${CODE_INTEL_ROUTING_TEXT[tool]}.`;

      // Act
      const system = EXPLORER_SYSTEM;

      // Assert
      assertMentions(system, [line]);
    });
  }

  for (const tool of UNOFFERED_ROUTING) {
    it(`holds no question-to-tool line of a tool its charter does not offer: ${tool}`, () => {
      // Arrange
      const line = CODE_INTEL_ROUTING_TEXT[tool];

      // Act
      const system = EXPLORER_SYSTEM;

      // Assert
      assertOmits(system, [line]);
    });
  }
});

describe("runExplorerChild", () => {
  it("stores the report of an explore_parallel brief under its key and answers the short line", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runExplorerChild(fanOutInput(KEY, "survey the crews"), { llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY) });

    // Assert
    deepStrictEqual([answer, [...memory.stored]], [EXPLORE_PARALLEL_ACK, [[KEY, { ok: true, reply: "the report" }]]]);
  });

  it("stores nothing for an explore_parallel brief whose key its fan-out retired meanwhile, and answers the short line", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runExplorerChild(fanOutInput(KEY, "survey the crews"), {
      llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY), live: () => false,
    });

    // Assert
    deepStrictEqual([answer, [...memory.stored]], [EXPLORE_PARALLEL_ACK, []]);
  });

  it("stores the failure of an explore_parallel brief under its key and still answers the short line", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [new Error("provider unreachable")];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runExplorerChild(fanOutInput(KEY, "survey the crews"), { llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY) });

    // Assert
    assertFailureLeftInMemory(answer, memory, KEY, "provider unreachable");
  });

  it("refuses a spawn_agent brief on a slot of explore_parallel, acting on nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();

    // Act
    const run = runExplorerChild("survey the crews", { llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY) });

    // Assert
    await rejects(run, { message: EXPLORER_SLOT_REFUSAL });
  });

  it("answers a spawn_agent brief with its report, storing nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runExplorerChild("survey the crews", { llm, log: new FakeLogger(), memory, issued: issuing(KEY) });

    // Assert
    deepStrictEqual([answer, memory.stored.size], ["the report", 0]);
  });

  it("treats, as the plain explorer, a fan-out input with an issued key as a lone brief, the key left to its slot", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();
    const keys = new FakeIssuedKeys();
    keys.keys = [KEY];

    // Act
    const answer = await runExplorerChild(fanOutInput(KEY, "survey the crews"), {
      llm, log: new FakeLogger(), memory, issued: keys.issued,
    });

    // Assert
    deepStrictEqual([answer, memory.stored.size, keys.taken], ["the report", 0, []]);
  });

  it("refuses, on a slot, a fan-out input whose key the turn never issued, acting on nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();
    const crafted = fanOutInput(`${EXPLORE_KEY_PREFIX}:99`, "survey the crews");

    // Act
    const run = runExplorerChild(crafted, { llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY) });

    // Assert
    await rejects(run, { message: EXPLORER_SLOT_REFUSAL });
  });

  it("runs, on a slot, a fan-out input whose key the turn issued", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["the report"];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runExplorerChild(fanOutInput(KEY, "survey the crews"), {
      llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY),
    });

    // Assert
    deepStrictEqual([answer, [...memory.stored]], [EXPLORE_PARALLEL_ACK, [[KEY, { ok: true, reply: "the report" }]]]);
  });
});
