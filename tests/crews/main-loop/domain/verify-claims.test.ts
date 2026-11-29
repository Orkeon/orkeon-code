// verify_claims, its pure part: the slots, the claims read, their split across verifiers, the plan under the
// session's rules and the turn's spawns, the input a verifier is handed and the joined verdicts. Run:
//   node --test tests/crews/main-loop/domain/verify-claims.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import {
  CLAIMS_PER_VERIFIER, VERIFIER_SLOTS, claimsText, joinVerdicts, parseClaims, planVerification, splitClaims,
} from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import { EXPLORER_SLOTS } from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import { NO_SPAWN_LEFT, verifyClaimsDenied } from "../../../../src/crews/main-loop/domain/prompts.ts";
import {
  CLAIMS_TEXT, DENY_CLAIM_2, READ_CASES, REFUSED_CASES, SPLIT_CASES, claim, claims,
} from "./verify-claims.fixtures.ts";

describe("VERIFIER_SLOTS", () => {
  it("are four slots of the verifier's own, as many as the explorer's, so the turn's permit leaves room for them", () => {
    // Arrange
    const explorers = EXPLORER_SLOTS.length;

    // Act
    const slots = [...VERIFIER_SLOTS];

    // Assert
    deepStrictEqual([slots, explorers], [["verifier-1", "verifier-2", "verifier-3", "verifier-4"], 4]);
  });
});

describe("parseClaims", () => {
  for (const c of READ_CASES) {
    it(c.name, () => {
      // Arrange
      const { input } = c;

      // Act
      const parsed = parseClaims(input);

      // Assert
      deepStrictEqual(parsed, { ok: true, claims: c.claims });
    });
  }

  for (const c of REFUSED_CASES) {
    it(c.name, () => {
      // Arrange
      const { input } = c;

      // Act
      const parsed = parseClaims(input);

      // Assert
      deepStrictEqual(parsed, { ok: false, refused: c.refused });
    });
  }
});

describe("splitClaims", () => {
  for (const c of SPLIT_CASES) {
    it(c.name, () => {
      // Arrange
      const all = claims(c.count);

      // Act
      const groups = splitClaims(all, CLAIMS_PER_VERIFIER);

      // Assert
      deepStrictEqual([groups.map((g) => g.length), groups.flat()], [c.sizes, all]);
    });
  }
});

describe("claimsText", () => {
  it("hands the verifier one line per claim: its id, its text and what it cites", () => {
    // Arrange
    const group = claims(2);

    // Act
    const text = claimsText(group);

    // Assert
    strictEqual(text, CLAIMS_TEXT);
  });
});

describe("planVerification", () => {
  it("refuses the groups past the spawns the turn has left, and runs the others", () => {
    // Arrange
    const groups = [[claim(1)], [claim(2)], [claim(3)]];

    // Act
    const plan = planVerification(groups, 2, []);

    // Assert
    deepStrictEqual(plan, [{ claims: [claim(1)] }, { claims: [claim(2)] }, { claims: [claim(3)], refusal: NO_SPAWN_LEFT }]);
  });

  it("refuses a group a deny rule on spawn_agent covers as the spawn of the verifier, taking no spawn", () => {
    // Arrange
    const groups = [[claim(1)], [claim(2)], [claim(3)]];

    // Act
    const plan = planVerification(groups, 2, [DENY_CLAIM_2]);

    // Assert
    deepStrictEqual(plan, [
      { claims: [claim(1)] },
      { claims: [claim(2)], refusal: verifyClaimsDenied("deny spawn_agent input=*claim 2*") },
      { claims: [claim(3)] },
    ]);
  });
});

describe("joinVerdicts", () => {
  it("counts the verdicts, then gives one line per claim in the call's order, a failed verifier's claims unverifiable", () => {
    // Arrange
    const entries = [
      { claims: [claim(1), claim(2)], settled: { status: "ok" as const, reply: "c2 refuted — src/2.ts:2 says no\nc1 confirmed — src/1.ts:1 holds" } },
      { claims: [claim(3)], settled: { status: "failed" as const, error: "the wait\nran out" } },
    ];

    // Act
    const result = joinVerdicts(entries);

    // Assert
    strictEqual(result, [
      "Verdicts: 1 confirmed, 1 refuted, 1 unverifiable",
      "c1 confirmed — src/1.ts:1 holds",
      "c2 refuted — src/2.ts:2 says no",
      "c3 unverifiable — failed: the wait ran out",
    ].join("\n"));
  });
});
