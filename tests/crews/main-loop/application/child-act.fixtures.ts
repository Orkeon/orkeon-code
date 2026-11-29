// The two kinds of slot runChildBody serves (the explorer's, the verifier's), and the inputs a slot refuses.
import type { ChildSlotKind } from "../../../../src/crews/main-loop/application/child-act.ts";
import { EXPLORER_SLOT_REFUSAL, VERIFIER_SLOT_REFUSAL } from "../../../../src/crews/main-loop/application/messages.ts";
import { EXPLORE_KEY_PREFIX, fanOutInput } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { VERIFY_KEY_PREFIX } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import { EXPLORE_PARALLEL_ACK, VERIFY_CLAIMS_ACK } from "../../../../src/crews/main-loop/domain/prompts.ts";

export const EXPLORER_SLOT: ChildSlotKind = { prefix: EXPLORE_KEY_PREFIX, refusal: EXPLORER_SLOT_REFUSAL, ack: EXPLORE_PARALLEL_ACK };
export const VERIFIER_SLOT: ChildSlotKind = { prefix: VERIFY_KEY_PREFIX, refusal: VERIFIER_SLOT_REFUSAL, ack: VERIFY_CLAIMS_ACK };

/** A reader of the keys the turn issued: true for those of `keys` alone. */
export const issuing = (...keys: string[]) => (key: string): boolean => keys.includes(key);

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
