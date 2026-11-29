// The checks of runExplorerChild's tests, over node:assert.
import { deepStrictEqual, strictEqual } from "node:assert";
import { EXPLORE_PARALLEL_ACK } from "../../../../src/crews/main-loop/domain/prompts.ts";
import type { FakeCrewMemory } from "../../../support/doubles/fake-crew-memory.ts";

/** The explorer of a fan-out failed: its failure is under `key` alone, and it answered the short line, not the error. */
export function assertFailureLeftInMemory(answer: string, memory: FakeCrewMemory, key: string, error: string): void {
  deepStrictEqual([...memory.stored], [[key, { ok: false, error }]], `the failure is not alone under ${key}`);
  strictEqual(answer, EXPLORE_PARALLEL_ACK, "the failed explorer did not answer the short line");
}
