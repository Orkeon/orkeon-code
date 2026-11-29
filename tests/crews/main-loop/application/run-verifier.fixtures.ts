// The inputs runVerifier refuses, the rules of the verifier's system message with the marker that pins each one
// (docs/turn.md, "The verifier"), and the keys of the slot cases.
import { VERIFIER_SYSTEM } from "../../../../src/crews/main-loop/application/prompts.ts";
import { VERIFY_KEY_PREFIX } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import { EXPLORE_KEY_PREFIX } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { MAX_BRIEF_CHARS } from "../../../../src/shared/domain/agents/charter.ts";

export const REFUSED_INPUTS: readonly { name: string; input: unknown; error: RegExp }[] = [
  { name: "an empty input", input: "   ", error: /verifier: no claim to check/ },
  { name: "an input that is not text", input: { claims: [] }, error: /verifier: no claim to check/ },
  { name: "an input over MAX_BRIEF_CHARS", input: "x".repeat(MAX_BRIEF_CHARS + 1), error: new RegExp(`over ${MAX_BRIEF_CHARS}; send fewer`) },
];

export const VERIFIER_RULE_MARKERS: Record<string, string> = {
  "the claims are the user message, one per line": "The user message lists the claims, one per line",
  "the claims are all it knows": "It is all you know of the task",
  "changes nothing": "Change nothing: read and search only",
  "refutes first": "Try to refute each claim first",
  "reads every cited range": "read every range it cites",
  "follows a symbol with the index": "look it up with the index tools",
  "confirmed only on a line seen": "`confirmed` only when you saw the lines that make the claim true, and cite them",
  "a confirmation cites a file of the claim, other files besides": "one at least in a file the claim cites, the others besides",
  "cites paths relative to the mount": "the path relative to /workspace",
  "refuted on lines that say otherwise or are gone": "`refuted` when the lines say otherwise, or the file or the line does not exist",
  "unverifiable when the reads do not settle it": "`unverifiable` when what you can read does not settle it",
  "adds no claim": "add no claim, report no other finding",
  "never guesses a line": "never guess a line you did not read",
  "independent reads go out together": "go out together, in one message",
  "gives its verdicts before its last iteration": "give the verdicts you hold before",
  "one line per claim, in order, nothing else": "one line per claim, in the order given, and nothing else",
  "the shape of the verdict line": "`<id> confirmed|refuted|unverifiable — <path:line> <the evidence in a few words>`",
  "the language of the claims": "Write the evidence in the language of the claims",
};

/** The request of the verifier's act: its system message, plan, its cap. */
export const VERIFIER_REQUEST = { system: VERIFIER_SYSTEM, permissionMode: "plan", maxIterations: 20 };

/** The key check of a crew that issued exactly `keys`. */
export const issuing = (...keys: string[]) => (key: string): boolean => keys.includes(key);

/** The key the turn issued to the verifier of the cases, and one an explorer's fan-out holds. */
export const KEY = `${VERIFY_KEY_PREFIX}:1`;
export const EXPLORER_KEY = `${EXPLORE_KEY_PREFIX}:1`;
/** A key under the verifier's prefix that the turn never issued. */
export const UNISSUED_KEY = `${VERIFY_KEY_PREFIX}:99`;

/** The refusal of a verifier stopped at its 20 iterations. */
export const OUT_OF_ITERATIONS = /used its 20 tool-call turns without its verdicts/;
