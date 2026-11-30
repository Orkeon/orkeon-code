// The main loop's verifier charter: it can run, read-only, its tools kept by plan mode, fewer iterations than the
// explorer; and whether the session's rules let a turn reach it. Run:
//   node --test tests/crews/main-loop/domain/verifier-charter.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { VERIFIER_CHARTER, VERIFIER_TOOLS, verifierReachable } from "../../../../src/crews/main-loop/domain/verifier-charter.ts";
import { EXPLORER_CHARTER } from "../../../../src/crews/main-loop/domain/explorer-charter.ts";
import { charterCatalogue, charterProblems } from "../../../../src/shared/domain/agents/charter.ts";
import { VERIFIER_REACHABLE_CASES } from "./verifier-charter.fixtures.ts";

describe("VERIFIER_CHARTER", () => {
  it("is a charter that can run: a kebab name, a read-only mode, tools that mode offers", () => {
    // Arrange
    const charter = VERIFIER_CHARTER;

    // Act
    const problems = charterProblems(charter);

    // Assert
    deepStrictEqual(problems, []);
  });

  it("is offered every tool it names, none dropped by plan mode or its disallowed list", () => {
    // Arrange
    const charter = VERIFIER_CHARTER;

    // Act
    const catalogue = charterCatalogue(charter);

    // Assert
    deepStrictEqual(catalogue, [...VERIFIER_TOOLS]);
  });

  it("names only tools the explorer is offered too: reads and searches, no shell, no write", () => {
    // Arrange
    const explorer = new Set(EXPLORER_CHARTER.tools);

    // Act
    const beyond = VERIFIER_TOOLS.filter((tool) => !explorer.has(tool));

    // Assert
    deepStrictEqual(beyond, []);
  });

  it("acts on fewer iterations than the explorer: it reads what is cited", () => {
    // Arrange
    const explorer = EXPLORER_CHARTER.maxIterations;

    // Act
    const iterations = VERIFIER_CHARTER.maxIterations;

    // Assert
    ok(iterations < explorer, `${iterations} >= ${explorer}`);
  });
});

describe("verifierReachable", () => {
  for (const c of VERIFIER_REACHABLE_CASES) {
    it(c.name, () => {
      // Arrange
      const { rules } = c;

      // Act
      const reachable = verifierReachable(rules);

      // Assert
      strictEqual(reachable, c.reachable);
    });
  }
});
