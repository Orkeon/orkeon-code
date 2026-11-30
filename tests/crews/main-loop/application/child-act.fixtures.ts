// The two kinds of slot runChildBody serves (the explorer's, the verifier's), the inputs a slot refuses, and how a
// slot's body settles on each outcome of its run.
import type { ChildSlotKind } from "../../../../src/crews/main-loop/application/child-act.ts";
import { EXPLORER_SLOT_REFUSAL, VERIFIER_SLOT_REFUSAL, slotRetired } from "../../../../src/crews/main-loop/application/messages.ts";
import { EXPLORE_KEY_PREFIX, fanOutInput } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { VERIFY_KEY_PREFIX } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import { EXPLORE_PARALLEL_ACK, VERIFY_CLAIMS_ACK } from "../../../../src/crews/main-loop/domain/prompts.ts";

export const EXPLORER_SLOT: ChildSlotKind = { prefix: EXPLORE_KEY_PREFIX, refusal: EXPLORER_SLOT_REFUSAL, ack: EXPLORE_PARALLEL_ACK };
export const VERIFIER_SLOT: ChildSlotKind = { prefix: VERIFY_KEY_PREFIX, refusal: VERIFIER_SLOT_REFUSAL, ack: VERIFY_CLAIMS_ACK };

/** Each kind of slot with the key its tool issues. */
export const SLOT_KINDS: ReadonlyArray<{ kind: string; slot: ChildSlotKind; key: string }> = [
  { kind: "explorer", slot: EXPLORER_SLOT, key: `${EXPLORE_KEY_PREFIX}:1` },
  { kind: "verifier", slot: VERIFIER_SLOT, key: `${VERIFY_KEY_PREFIX}:1` },
];

/** The inputs a slot refuses, acting on nothing: the key it issued, and the input given. */
export const SLOT_REFUSALS: ReadonlyArray<{ name: string; slot: ChildSlotKind; issued: string; input: string }> = [
  { name: "refuses a spawn_agent input on a slot of explore_parallel", slot: EXPLORER_SLOT, issued: `${EXPLORE_KEY_PREFIX}:1`, input: "survey the crews" },
  { name: "refuses, on a slot of explore_parallel, a fan-out input whose key the turn never issued", slot: EXPLORER_SLOT, issued: `${EXPLORE_KEY_PREFIX}:1`, input: fanOutInput(`${EXPLORE_KEY_PREFIX}:99`, "survey the crews") },
  { name: "refuses a spawn_agent input on a slot of verify_claims", slot: VERIFIER_SLOT, issued: `${VERIFY_KEY_PREFIX}:1`, input: "c1: a [cites src/a.ts:1]" },
  { name: "refuses, on a slot of verify_claims, a fan-out input whose key the turn never issued", slot: VERIFIER_SLOT, issued: `${VERIFY_KEY_PREFIX}:1`, input: fanOutInput(`${VERIFY_KEY_PREFIX}:99`, "c1: a") },
  { name: "refuses, on a slot of verify_claims, a fan-out input issued to an explorer", slot: VERIFIER_SLOT, issued: `${EXPLORE_KEY_PREFIX}:1`, input: fanOutInput(`${EXPLORE_KEY_PREFIX}:1`, "c1: a") },
];

/** The failure a slot's run ends on, in the outcome cases. */
export const RUN_FAILURE = "provider unreachable";

/** How a slot's body settles on each outcome of its run: what its run gives (`answer`, a failure when null), whether
 *  the key is still live, retired the moment its outcome is stored (`retireOnStore`, the fan-out settling on it), the
 *  run cancelled, the memory refusing; then the line it answers or `rejected: <why>`, and what its key's row holds. */
export const BODY_OUTCOMES: ReadonlyArray<{
  name: string; answer: string | null; live: boolean; retireOnStore?: boolean; cancelled: boolean; refuseStore: boolean;
  settles: (ack: string, key: string) => string; stored: (key: string) => Array<[string, unknown]>;
}> = [
  {
    name: "stores the answer under its key and answers the short line",
    answer: "the answer", live: true, cancelled: false, refuseStore: false,
    settles: (ack) => ack, stored: (key) => [[key, { ok: true, reply: "the answer" }]],
  },
  {
    name: "stores the failure under its key and still answers the short line",
    answer: null, live: true, cancelled: false, refuseStore: false,
    settles: (ack) => ack, stored: (key) => [[key, { ok: false, error: RUN_FAILURE }]],
  },
  {
    name: "answers the short line when the memory refuses the outcome",
    answer: "the answer", live: true, cancelled: false, refuseStore: true,
    settles: (ack) => ack, stored: () => [],
  },
  {
    name: "answers the short line when its fan-out retires the key once the answer is stored",
    answer: "the answer", live: true, retireOnStore: true, cancelled: false, refuseStore: false,
    settles: (ack) => ack, stored: (key) => [[key, { ok: true, reply: "the answer" }]],
  },
  {
    name: "answers the short line when its fan-out retires the key once the failure is stored",
    answer: null, live: true, retireOnStore: true, cancelled: false, refuseStore: false,
    settles: (ack) => ack, stored: (key) => [[key, { ok: false, error: RUN_FAILURE }]],
  },
  {
    name: "rejects, storing nothing, when its fan-out retired the key though the run answered",
    answer: "the answer", live: false, cancelled: false, refuseStore: false,
    settles: (_ack, key) => `rejected: ${slotRetired(key)}`, stored: () => [],
  },
  {
    name: "rejects with its failure, storing nothing, when its fan-out retired the key",
    answer: null, live: false, cancelled: false, refuseStore: false,
    settles: () => `rejected: ${RUN_FAILURE}`, stored: () => [],
  },
  {
    name: "rejects when its run was cancelled though the run answered",
    answer: "the answer", live: true, cancelled: true, refuseStore: false,
    settles: (_ack, key) => `rejected: ${slotRetired(key)}`, stored: (key) => [[key, { ok: true, reply: "the answer" }]],
  },
  {
    name: "rejects with its failure when its run was cancelled",
    answer: null, live: true, cancelled: true, refuseStore: false,
    settles: () => `rejected: ${RUN_FAILURE}`, stored: (key) => [[key, { ok: false, error: RUN_FAILURE }]],
  },
];
