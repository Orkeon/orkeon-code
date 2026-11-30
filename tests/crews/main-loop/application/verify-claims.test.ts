// verify_claims' use case: the claims read and split, the groups the session's rules and the turn's spawns leave room
// for run together on the verifier's slots, the verdicts joined. Over a FakeChildRuntime. Run:
//   node --test tests/crews/main-loop/application/verify-claims.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { verifyClaims } from "../../../../src/crews/main-loop/application/verify-claims.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { VERIFY_KEY_PREFIX } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import { MAIN_LOOP_BUDGET } from "../../../../src/crews/main-loop/domain/turn-budget.ts";
import { NO_SPAWN_LEFT, VERIFY_CLAIMS_NO_CLAIMS, verifyClaimsDenied } from "../../../../src/crews/main-loop/domain/prompts.ts";
import { DENY_VERIFIER, SEVEN_CONFIRMED, TWO_RANKED, claimsInput, rankingJudge, verifySetup } from "./verify-claims.fixtures.ts";

describe("verifyClaims", () => {
  it("names first the confirmed claim the decision model chose, with verify.rank on", async () => {
    // Arrange
    const { deps } = verifySetup(0);
    deps.judge = rankingJudge("c2");

    // Act
    const result = await verifyClaims(claimsInput(2), deps);

    // Assert
    deepStrictEqual(result, { ok: true, report: TWO_RANKED });
  });

  it("splits seven claims across two verifiers on the verifier's own slots, and joins their verdicts", async () => {
    // Arrange
    const { runtime, deps } = verifySetup(0);

    // Act
    const result = await verifyClaims(claimsInput(7), deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.map((s) => s.agent)], [{ ok: true, report: SEVEN_CONFIRMED }, ["verifier-1", "verifier-2"]]);
  });

  it("hands each verifier a key the turn issued under the verifier's prefix", async () => {
    // Arrange
    const { runtime, deps } = verifySetup(0);

    // Act
    await verifyClaims(claimsInput(2), deps);

    // Assert
    deepStrictEqual(runtime.spawned.map((s) => JSON.parse(s.input).fanOutKey), [`${VERIFY_KEY_PREFIX}:1`]);
  });

  it("counts the spawns the turn already started, explorers included, and leaves the claims past them unverifiable", async () => {
    // Arrange
    const { runtime, deps } = verifySetup(MAIN_LOOP_BUDGET.spawnedAgents - 1);

    // Act
    const result = await verifyClaims(claimsInput(7), deps);

    // Assert
    deepStrictEqual(
      [runtime.spawned.length, result.ok && result.report.split("\n").slice(-1)],
      [1, [`c7 unverifiable — refused: ${NO_SPAWN_LEFT}`]],
    );
  });

  it("starts no verifier under a deny rule on a spawn of it, every claim coming back unverifiable with the rule", async () => {
    // Arrange
    const { runtime, deps } = verifySetup(0, [DENY_VERIFIER]);

    // Act
    const result = await verifyClaims(claimsInput(1), deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.length], [{
      ok: true,
      report: `Verdicts: 0 confirmed, 0 refuted, 1 unverifiable\nc1 unverifiable — refused: ${verifyClaimsDenied("deny spawn_agent agent=verifier")}`,
    }, 0]);
  });

  it("refuses a call without claims, starting no verifier", async () => {
    // Arrange
    const { runtime, deps } = verifySetup(0);

    // Act
    const result = await verifyClaims({ claims: [] }, deps);

    // Assert
    deepStrictEqual([result, runtime.spawned.length], [{ ok: false, refused: VERIFY_CLAIMS_NO_CLAIMS }, 0]);
  });

  it("tells the operator why a call without claims started no verifier", async () => {
    // Arrange
    const { deps } = verifySetup(0);

    // Act
    await verifyClaims({ claims: [] }, deps);

    // Assert
    deepStrictEqual((deps.log as FakeLogger).lines, [`warn: ${VERIFY_CLAIMS_NO_CLAIMS}`]);
  });
});
