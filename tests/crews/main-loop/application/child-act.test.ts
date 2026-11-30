// The body of a read-only child of the turn on a slot of its fan-out tool, over both kinds (the explorer's, the
// verifier's). Run:
//   node --test tests/crews/main-loop/application/child-act.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { runChildBody } from "../../../../src/crews/main-loop/application/child-act.ts";
import { fanOutInput } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { FakeCrewMemory } from "../../../support/doubles/fake-crew-memory.ts";
import { FakeIssuedKeys } from "../../../support/doubles/fake-issued-keys.ts";
import { FakeLlm } from "../../../support/doubles/fake-llm.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { BODY_OUTCOMES, RUN_FAILURE, SLOT_KINDS, SLOT_REFUSALS } from "./child-act.fixtures.ts";

describe("runChildBody", () => {
  for (const c of SLOT_REFUSALS) {
    it(`${c.name}, acting on nothing`, async () => {
      // Arrange
      const llm = new FakeLlm();
      const acted: unknown[] = [];

      // Act
      const refused = await runChildBody(c.input, { llm, log: new FakeLogger(), memory: new FakeCrewMemory(), slot: true, issued: new FakeIssuedKeys(c.issued).issued },
        c.slot, async (input) => { acted.push(input); return "answer"; }).then(() => null, (error: Error) => error.message);

      // Assert
      deepStrictEqual([refused, acted], [c.slot.refusal, []]);
    });
  }

  for (const k of SLOT_KINDS) {
    it(`treats, as the plain ${k.kind}, a fan-out input with an issued key as its own, the key left to its slot`, async () => {
      // Arrange
      const memory = new FakeCrewMemory();
      const keys = new FakeIssuedKeys(k.key);
      const input = fanOutInput(k.key, "the input");

      // Act
      const answer = await runChildBody(input, { llm: new FakeLlm(), log: new FakeLogger(), memory, issued: keys.issued },
        k.slot, async (given) => `answered ${String(given).length}`);

      // Assert
      deepStrictEqual([answer, memory.stored.size, keys.taken], [`answered ${input.length}`, 0, []]);
    });
  }

  for (const k of SLOT_KINDS) {
    for (const c of BODY_OUTCOMES) {
      it(`${c.name}, on a slot of the ${k.kind}`, async () => {
        // Arrange
        const memory = new FakeCrewMemory();
        memory.refusal = c.refuseStore ? new Error("memory refused") : undefined;
        let live = c.live;
        memory.onStore = c.retireOnStore === true ? () => { live = false; } : undefined;
        const deps = {
          llm: new FakeLlm(), log: new FakeLogger(), memory, slot: true, issued: new FakeIssuedKeys(k.key).issued,
          live: () => live, cancelled: () => c.cancelled,
        };
        const run = async (): Promise<string> => {
          if (c.answer === null) throw new Error(RUN_FAILURE);
          return c.answer;
        };

        // Act
        const settled = await runChildBody(fanOutInput(k.key, "the input"), deps, k.slot, run)
          .then((answer) => answer, (error: Error) => `rejected: ${error.message}`);

        // Assert
        deepStrictEqual([settled, [...memory.stored]], [c.settles(k.slot.ack, k.key), c.stored(k.key)]);
      });
    }
  }
});
