// The explorer's report: the path:line citations it carries, and whether it carries none. Run:
//   node --test tests/crews/main-loop/domain/report.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { isUnsourced, reportCitations } from "../../../../src/crews/main-loop/domain/report.ts";
import { CITATION_CASES, ECHOED_EXAMPLE_REPORT, SOURCED_REPORT, UNSOURCED_REPORT } from "./report.fixtures.ts";

describe("reportCitations", () => {
  for (const c of CITATION_CASES) {
    it(c.name, () => {
      // Arrange
      const { report } = c;

      // Act
      const citations = reportCitations(report);

      // Assert
      deepStrictEqual(citations, c.expected);
    });
  }
});

describe("isUnsourced", () => {
  it("marks a report that cites no path:line as unsourced", () => {
    // Arrange
    const report = UNSOURCED_REPORT;

    // Act
    const unsourced = isUnsourced(report);

    // Assert
    strictEqual(unsourced, true);
  });

  it("marks a report that only echoes the prompt's example as unsourced", () => {
    // Arrange
    const report = ECHOED_EXAMPLE_REPORT;

    // Act
    const unsourced = isUnsourced(report);

    // Assert
    strictEqual(unsourced, true);
  });

  it("does not mark a report that cites a path:line", () => {
    // Arrange
    const report = SOURCED_REPORT;

    // Act
    const unsourced = isUnsourced(report);

    // Assert
    strictEqual(unsourced, false);
  });
});
