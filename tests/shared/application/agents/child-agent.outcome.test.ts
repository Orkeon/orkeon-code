// The child's side of the protocol (leaveChildOutcome): what it leaves under its key, and nothing once its key was
// retired. Over a FakeCrewMemory. Run:
//   node --test tests/shared/application/agents/child-agent.outcome.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { leaveChildOutcome } from "../../../../src/shared/application/agents/child-agent.ts";
import { FakeCrewMemory } from "../../../support/doubles/fake-crew-memory.ts";
import { FAILURE, KEY, OUTCOME_CASES, REPLY } from "./child-agent.outcome.fixtures.ts";

describe("leaveChildOutcome", () => {
  for (const c of OUTCOME_CASES) {
    it(c.name, async () => {
      // Arrange
      const memory = new FakeCrewMemory();
      const work = async (): Promise<string> => {
        if (c.fails) throw new Error(FAILURE);
        return REPLY;
      };

      // Act
      const result = await leaveChildOutcome(memory, KEY, c.instanceId, work, () => c.live)
        .then((reply) => ({ reply }), (error: Error) => ({ error: error.message }));

      // Assert
      deepStrictEqual([result, [...memory.stored]], [c.fails ? { error: FAILURE } : { reply: REPLY }, c.stored]);
    });
  }

  for (const c of OUTCOME_CASES) {
    it(`reports what became of the outcome's write, when it ${c.name.replace(/^leaves/, "would leave")}`, async () => {
      // Arrange
      const written: string[] = [];
      const work = async (): Promise<string> => {
        if (c.fails) throw new Error(FAILURE);
        return REPLY;
      };

      // Act
      await leaveChildOutcome(new FakeCrewMemory(), KEY, c.instanceId, work, () => c.live, (write) => written.push(write))
        .catch(() => undefined);

      // Assert
      deepStrictEqual(written, c.written);
    });
  }

  it("reports no write when the memory refuses the outcome", async () => {
    // Arrange
    const memory = new FakeCrewMemory();
    memory.refusal = new Error("memory refused");
    const written: string[] = [];

    // Act
    await leaveChildOutcome(memory, KEY, undefined, async () => REPLY, () => true, (write) => written.push(write))
      .catch(() => undefined);

    // Assert
    deepStrictEqual(written, []);
  });
});
