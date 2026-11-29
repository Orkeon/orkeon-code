// explore_parallel's pure part: the briefs read from the tool's input, the share the spawns left run, the input of
// one explorer, the joined result. Run:
//   node --test tests/crews/main-loop/domain/explore-parallel.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import {
  denyingRule, fanOutInput, joinReports, parseBriefs, parseFanOutInput, planFanOut,
} from "../../../../src/crews/main-loop/domain/explore-parallel.ts";
import {
  BRIEF_WITH_PATHS, CAP, DENY_SECRET, JOINED_PAIR, PARSE_CASES, PLAN_CASES, SETTLED_PAIR, THREE,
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
});
