// The decision model in the fan-out: explore_parallel's joined reports pruned past the limit with compaction.prune on,
// and the confirmed claim of verify_claims to spot-check first with verify.rank on; each fail-open. Over a
// FakeDecisionModel and a FakeConfigStore. Run:
//   node --test tests/crews/main-loop/application/fan-out-judge.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { prunedEntries, spotCheck } from "../../../../src/crews/main-loop/application/fan-out-judge.ts";
import { VERIFY_RANK_WITHOUT_DECISION_MODEL } from "../../../../src/crews/main-loop/application/messages.ts";
import {
  CHOSE_C3, CLAIMS, LONG_ENTRIES, MIDDLE_LEAST, ONE_CONFIRMED, PRUNED_LINE, SECOND_PRUNED, SHORT_ENTRIES, TWO_CONFIRMED, judgeSetup,
} from "./fan-out-judge.fixtures.ts";

describe("prunedEntries", () => {
  it("cuts the least relevant section once the joined reports pass the limit, with compaction.prune on", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.answers = MIDDLE_LEAST;

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    deepStrictEqual(entries.map((e) => e.settled), [LONG_ENTRIES[0].settled, { status: "ok", reply: SECOND_PRUNED }]);
  });

  it("asks about each report against its own brief's question", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.answers = MIDDLE_LEAST;

    // Act
    await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    deepStrictEqual(decision.asked.map((a) => String(a.state).split("\n")[0]), ["Question: where is the gate?", "Question: who calls it?"]);
  });

  it("says in the log how much it cut", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.answers = MIDDLE_LEAST;

    // Act
    await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    deepStrictEqual(log.lines, [PRUNED_LINE]);
  });

  it("leaves the reports as they came with compaction.prune off, and asks nothing", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup();

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    deepStrictEqual([entries === LONG_ENTRIES, decision.asked.length], [true, 0]);
  });

  it("leaves reports under the limit as they came, and asks nothing", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });

    // Act
    const entries = await prunedEntries(SHORT_ENTRIES, judge, log);

    // Assert
    deepStrictEqual([entries === SHORT_ENTRIES, decision.asked.length], [true, 0]);
  });

  it("leaves the reports as they came when the decision model throws", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.failure = new Error("down");

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    strictEqual(entries, LONG_ENTRIES);
  });

  it("leaves the reports as they came when asking whether a decision model exists throws", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.availabilityFailure = new Error("host gone");

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    strictEqual(entries, LONG_ENTRIES);
  });

  it("leaves the reports as they came when the host has no decision model", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.present = false;

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    strictEqual(entries, LONG_ENTRIES);
  });

  it("leaves the reports as they came when the setting cannot be read", async () => {
    // Arrange
    const { config, log, judge } = judgeSetup({ "compaction.prune": "on" });
    config.failure = new Error("unreadable");

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log);

    // Assert
    strictEqual(entries, LONG_ENTRIES);
  });
});

describe("prunedEntries, a run cancelled", () => {
  it("leaves the reports as they came when the run was cancelled, and asks nothing", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "compaction.prune": "on" });
    decision.answers = MIDDLE_LEAST;

    // Act
    const entries = await prunedEntries(LONG_ENTRIES, judge, log, () => true);

    // Assert
    deepStrictEqual([entries, decision.asked.length], [LONG_ENTRIES, 0]);
  });
});

describe("spotCheck, a run cancelled", () => {
  it("names none when the run was cancelled, and asks nothing", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.answers = CHOSE_C3;

    // Act
    const spot = await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log, () => true);

    // Assert
    deepStrictEqual([spot, decision.asked.length], [undefined, 0]);
  });
});

describe("spotCheck", () => {
  it("names the confirmed claim the model chose, at the line its verdict cites, with verify.rank on", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.answers = CHOSE_C3;

    // Act
    const spot = await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log);

    // Assert
    deepStrictEqual(spot, { id: "c3", ref: "src/3.ts:3" });
  });

  it("weighs the confirmed claims alone against the turn's request", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.answers = CHOSE_C3;

    // Act
    await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log);

    // Assert
    deepStrictEqual(
      [decision.asked[0].state, Object.keys((decision.asked[0].questions.carries as { criteria: object }).criteria)],
      ["where is the gate?", ["c1", "c3"]],
    );
  });

  it("names none with verify.rank off, and asks nothing", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup();
    decision.answers = CHOSE_C3;

    // Act
    const spot = await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log);

    // Assert
    deepStrictEqual([spot, decision.asked.length], [undefined, 0]);
  });

  it("names none when a single claim is confirmed, and asks nothing", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.answers = CHOSE_C3;

    // Act
    const spot = await spotCheck(CLAIMS, ONE_CONFIRMED, judge, log);

    // Assert
    deepStrictEqual([spot, decision.asked.length], [undefined, 0]);
  });

  it("names none and warns once when the host has no decision model", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.present = false;

    // Act
    const spot = await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log);

    // Assert
    deepStrictEqual([spot, log.lines], [undefined, [`warn: ${VERIFY_RANK_WITHOUT_DECISION_MODEL}`]]);
  });

  it("names none when asking whether a decision model exists throws", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.availabilityFailure = new Error("host gone");

    // Act
    const spot = await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log);

    // Assert
    strictEqual(spot, undefined);
  });

  it("names none when the decision model throws", async () => {
    // Arrange
    const { decision, log, judge } = judgeSetup({ "verify.rank": "on" });
    decision.failure = new Error("down");

    // Act
    const spot = await spotCheck(CLAIMS, TWO_CONFIRMED, judge, log);

    // Assert
    strictEqual(spot, undefined);
  });
});
