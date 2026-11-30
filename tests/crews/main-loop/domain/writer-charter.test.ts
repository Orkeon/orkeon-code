// The main loop's writer charter: its tools, its cap, and where a spawn reaches it. Run:
//   node --test tests/crews/main-loop/domain/writer-charter.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { WRITER_CHARTER, WRITER_TOOLS, writerReachable } from "../../../../src/crews/main-loop/domain/writer-charter.ts";
import { charterCatalogue } from "../../../../src/shared/domain/agents/charter.ts";
import { policyFor } from "../../../../src/shared/domain/agent-policy/mode-policy.ts";
import { WRITER_REACHABLE_CASES } from "./writer-charter.fixtures.ts";

describe("WRITER_CHARTER", () => {
  it("is offered every tool it names, the reads and the two writes of one file, in its mode", () => {
    // Arrange
    const charter = WRITER_CHARTER;

    // Act
    const catalogue = charterCatalogue(charter);

    // Assert
    deepStrictEqual(catalogue, [...WRITER_TOOLS]);
  });

  it("names no shell, no batch edit and no index build among its tools", () => {
    // Arrange
    const tools = WRITER_TOOLS;

    // Act
    const kept = tools.filter((t) => ["shell_command", "edit_batch", "structural_rewrite", "index_codebase"].includes(t));

    // Assert
    deepStrictEqual(kept, []);
  });

  it("acts in a mode that edits, since it writes its target", () => {
    // Arrange
    const mode = WRITER_CHARTER.mode;

    // Act
    const policy = policyFor(mode);

    // Assert
    strictEqual(policy.readOnly, false);
  });

  it("caps its iterations below the explorer's thirty", () => {
    // Arrange
    const charter = WRITER_CHARTER;

    // Act
    const cap = charter.maxIterations;

    // Assert
    ok(cap >= 1 && cap < 30, `the writer's cap is ${cap}`);
  });
});

describe("writerReachable", () => {
  for (const c of WRITER_REACHABLE_CASES) {
    it(c.name, () => {
      // Arrange
      const { mode, rules } = c;

      // Act
      const reachable = writerReachable(mode, rules);

      // Assert
      strictEqual(reachable, c.reachable);
    });
  }
});
