// explore_parallel's pure part: the briefs read from the tool's input, the share the spawns left run, the input of
// one explorer, the joined result. Run:
//   node --test tests/crews/main-loop/domain/explore-parallel.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { orchestratorRoom } from "../../../../src/shared/domain/agents/fan-out.ts";
import {
  EXPLORER_CONCURRENCY, MAIN_LOOP_CONCURRENCY, TURN_ORCHESTRATORS, briefText, denyingRule, fanOutInput, joinReports, parseBriefs, parseFanOutInput, planFanOut,
} from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import {
  BRIEF_WITH_PATHS, CAP, DENY_SECRET, JOINED_PAIR, JOINED_UNSOURCED, PARSE_CASES, PLAN_CASES, RENDER_CASES, SETTLED_PAIR,
  SETTLED_UNSOURCED, THREE,
} from "./explore-parallel.fixtures.ts";

describe("parseBriefs", () => {
  for (const c of PARSE_CASES) {
    it(c.name, () => {
      // Arrange
      const { input } = c;

      // Act
      const parsed = parseBriefs(input, CAP);

      // Assert
      deepStrictEqual(parsed, c.expected);
    });
  }
});

describe("briefText", () => {
  for (const c of RENDER_CASES) {
    it(c.name, () => {
      // Arrange
      const { brief } = c;

      // Act
      const text = briefText(brief);

      // Assert
      strictEqual(text, c.expected);
    });
  }
});

describe("MAIN_LOOP_CONCURRENCY", () => {
  it("leaves the turn's fan-out a permit for every slot while the turn waits on it", () => {
    // Arrange
    const waiting = TURN_ORCHESTRATORS;

    // Act
    const room = orchestratorRoom(waiting, MAIN_LOOP_CONCURRENCY, EXPLORER_CONCURRENCY);

    // Assert
    strictEqual(room, EXPLORER_CONCURRENCY);
  });
});

describe("planFanOut", () => {
  for (const c of PLAN_CASES) {
    it(c.name, () => {
      // Arrange
      const { remaining, rules } = c;

      // Act
      const plan = planFanOut(THREE, remaining, rules);

      // Assert
      deepStrictEqual(plan.map((p) => p.refusal ?? null), c.expected);
    });
  }
});

describe("denyingRule", () => {
  it("reads a deny rule on the brief against its text with its paths, as the spawn_agent input carries it", () => {
    // Arrange
    const rules = [DENY_SECRET];

    // Act
    const rule = denyingRule(rules, BRIEF_WITH_PATHS);

    // Assert
    deepStrictEqual(rule, DENY_SECRET);
  });
});

describe("fanOutInput and parseFanOutInput", () => {
  it("reads back the key and the brief of a fan-out input", () => {
    // Arrange
    const input = fanOutInput("main-loop:explore:1", "where is the gate?");

    // Act
    const call = parseFanOutInput(input);

    // Assert
    deepStrictEqual(call, { key: "main-loop:explore:1", brief: "where is the gate?" });
  });

  it("reads no fan-out call from a spawn_agent brief", () => {
    // Arrange
    const input = "{ where is the gate? }";

    // Act
    const call = parseFanOutInput(input);

    // Assert
    strictEqual(call, null);
  });
});

describe("joinReports", () => {
  it("joins one header per brief and keeps the ok report beside a failed one", () => {
    // Arrange
    const entries = SETTLED_PAIR;

    // Act
    const joined = joinReports(entries);

    // Assert
    strictEqual(joined, JOINED_PAIR);
  });

  it("marks the header of a report that cites no path:line as unsourced and keeps the report", () => {
    // Arrange
    const entries = SETTLED_UNSOURCED;

    // Act
    const joined = joinReports(entries);

    // Assert
    strictEqual(joined, JOINED_UNSOURCED);
  });
});
