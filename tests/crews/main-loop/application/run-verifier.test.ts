// The verifier's one act on the claims it is handed, and its body on a slot of verify_claims, over a FakeLlm. Run:
//   node --test tests/crews/main-loop/application/run-verifier.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, rejects, strictEqual } from "node:assert";

import { runVerifier, runVerifierChild } from "../../../../src/crews/main-loop/application/run-verifier.ts";
import { VERIFIER_SYSTEM } from "../../../../src/crews/main-loop/application/prompts.ts";
import { VERIFIER_CUT_SHORT, VERIFIER_SLOT_REFUSAL } from "../../../../src/crews/main-loop/application/messages.ts";
import { fanOutInput } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { VERIFY_CLAIMS_ACK } from "../../../../src/crews/main-loop/domain/prompts.ts";
import { budgetExhaustedAnswer, iterationsExhausted } from "../../../../src/shared/domain/llm-failure.ts";
import { FakeCrewMemory } from "../../../support/doubles/fake-crew-memory.ts";
import { FakeLlm } from "../../../support/doubles/fake-llm.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { FakeActRoute } from "../../../support/doubles/fake-act-route.ts";
import { FakeIssuedKeys } from "../../../support/doubles/fake-issued-keys.ts";
import { assertMentions } from "../../../support/assertions/text.ts";
import {
  EXPLORER_KEY, KEY, OUT_OF_ITERATIONS, UNISSUED_KEY, REFUSED_INPUTS, VERIFIER_REQUEST, VERIFIER_RULE_MARKERS, issuing,
} from "./run-verifier.fixtures.ts";

describe("runVerifier", () => {
  it("acts once on the trimmed claims in plan mode, with its system message and its cap", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["c1 confirmed — src/a.ts:1 holds"];

    // Act
    const verdicts = await runVerifier("  c1: a holds [cites src/a.ts:1]  ", { llm, log: new FakeLogger() });

    // Assert
    deepStrictEqual([verdicts, llm.acts], [
      "c1 confirmed — src/a.ts:1 holds",
      [{ prompt: "c1: a holds [cites src/a.ts:1]", request: VERIFIER_REQUEST }],
    ]);
  });

  it("asks its route once, under the verifier's name, about the claims", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["c1 refuted — src/a.ts:1 says no"];
    const route = new FakeActRoute();

    // Act
    await runVerifier("c1: a [cites src/a.ts:1]", { llm, log: new FakeLogger(), route: route.route });

    // Assert
    deepStrictEqual(route.asked, [{ crew: "verifier", brief: "c1: a [cites src/a.ts:1]" }]);
  });

  for (const c of REFUSED_INPUTS) {
    it(`refuses ${c.name} before any model call`, async () => {
      // Arrange
      const llm = new FakeLlm();

      // Act
      const run = runVerifier(c.input, { llm, log: new FakeLogger() });

      // Assert
      await rejects(run, c.error);
    });
  }

  it("returns the wrap-up of an act whose token budget ran out, under the line that says it is cut short", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [budgetExhaustedAnswer("c1 confirmed — src/a.ts:1")];

    // Act
    const verdicts = await runVerifier("c1: a [cites src/a.ts:1]", { llm, log: new FakeLogger() });

    // Assert
    strictEqual(verdicts, `${VERIFIER_CUT_SHORT}\n\nc1 confirmed — src/a.ts:1`);
  });

  it("refuses an act that used its iterations without its verdicts", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = [iterationsExhausted(20, "(max tool-call iterations reached without a final answer)")];

    // Act
    const run = runVerifier("c1: a [cites src/a.ts:1]", { llm, log: new FakeLogger() });

    // Assert
    await rejects(run, OUT_OF_ITERATIONS);
  });
});

describe("VERIFIER_SYSTEM", () => {
  for (const [rule, marker] of Object.entries(VERIFIER_RULE_MARKERS)) {
    it(`states the rule: ${rule}`, () => {
      // Arrange
      const system = VERIFIER_SYSTEM;

      // Act
      const text = system;

      // Assert
      assertMentions(text, [marker]);
    });
  }
});

describe("runVerifierChild", () => {
  it("stores the verdicts of verify_claims under the key the turn issued and answers the short line", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["c1 confirmed — src/a.ts:1 holds"];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runVerifierChild(fanOutInput(KEY, "c1: a [cites src/a.ts:1]"), {
      llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY),
    });

    // Assert
    deepStrictEqual([answer, [...memory.stored]], [VERIFY_CLAIMS_ACK, [[KEY, { ok: true, reply: "c1 confirmed — src/a.ts:1 holds" }]]]);
  });

  it("refuses a spawn_agent input on a slot of verify_claims, acting on nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    const memory = new FakeCrewMemory();

    // Act
    const run = runVerifierChild("c1: a [cites src/a.ts:1]", { llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY) });

    // Assert
    await rejects(run, (error: Error) => error.message === VERIFIER_SLOT_REFUSAL);
  });

  it("refuses, on a slot, a fan-out input issued to an explorer, acting on nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    const memory = new FakeCrewMemory();

    // Act
    const run = runVerifierChild(fanOutInput(EXPLORER_KEY, "c1: a"), {
      llm, log: new FakeLogger(), memory, slot: true, issued: issuing(EXPLORER_KEY),
    });

    // Assert
    await rejects(run, /verifier slot/);
  });

  it("refuses, on a slot, a verify_claims input whose key the turn never issued, acting on nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    const memory = new FakeCrewMemory();

    // Act
    const run = runVerifierChild(fanOutInput(UNISSUED_KEY, "c1: a [cites src/a.ts:1]"), {
      llm, log: new FakeLogger(), memory, slot: true, issued: issuing(KEY),
    });

    // Assert
    await rejects(run, (error: Error) => error.message === VERIFIER_SLOT_REFUSAL);
  });

  it("treats, as the plain verifier, a fan-out input with an issued key as its claims, the key left to its slot", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["c1 refuted — src/a.ts:1 says no"];
    const memory = new FakeCrewMemory();
    const keys = new FakeIssuedKeys();
    keys.keys = [KEY];

    // Act
    const answer = await runVerifierChild(fanOutInput(KEY, "c1: a [cites src/a.ts:1]"), {
      llm, log: new FakeLogger(), memory, issued: keys.issued,
    });

    // Assert
    deepStrictEqual([answer, memory.stored.size, keys.taken], ["c1 refuted — src/a.ts:1 says no", 0, []]);
  });

  it("answers a spawn_agent input with its verdicts, storing nothing", async () => {
    // Arrange
    const llm = new FakeLlm();
    llm.answers = ["c1 refuted — src/a.ts:1 says no"];
    const memory = new FakeCrewMemory();

    // Act
    const answer = await runVerifierChild("c1: a [cites src/a.ts:1]", { llm, log: new FakeLogger(), memory, issued: issuing(KEY) });

    // Assert
    deepStrictEqual([answer, memory.stored.size], ["c1 refuted — src/a.ts:1 says no", 0]);
  });
});
