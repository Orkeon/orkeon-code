// Where each batch of a plan stands, read off its files and the log. Run:
//   node --test tests/crews/dev-batches/domain/batch-progress.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import {
  auditsAtLaunch, auditsOf, batchNodes, everyDone, latestVerdict, mergedOf, stopOf,
} from "../../../../src/crews/dev-batches/domain/batch-progress.ts";
import { auditsDetail } from "../../../../src/crews/dev-batches/domain/markers.ts";
import { audited, GAPS, LAUNCH_DETAILS, LOG, NODE_CASES, NOT_AUDITED, RUNNING, STOP_CASES, VALID } from "./batch-progress.fixtures.ts";

describe("batchNodes", () => {
  for (const c of NODE_CASES) {
    it(c.name, () => {
      // Arrange
      const { files } = c;

      // Act
      const nodes = batchNodes(files);

      // Assert
      deepStrictEqual(nodes, c.expected);
    });
  }
});

describe("stopOf", () => {
  for (const c of STOP_CASES) {
    it(c.name, () => {
      // Arrange
      const { dev, after, launched } = c;

      // Act
      const stop = stopOf(dev, "F1", after, launched);

      // Assert
      deepStrictEqual(stop, c.expected);
    });
  }
});

describe("latestVerdict", () => {
  it("reads the last audit of the batch", () => {
    // Arrange
    const dev = audited(GAPS, VALID);

    // Act
    const verdict = latestVerdict(dev, "F1");

    // Assert
    strictEqual(verdict, "VALID");
  });

  it("is null while the last audit has written none", () => {
    // Arrange
    const dev = audited(VALID, RUNNING);

    // Act
    const verdict = latestVerdict(dev, "F1");

    // Assert
    strictEqual(verdict, null);
  });

  it("is null for a batch never audited", () => {
    // Arrange
    const dev = audited(VALID);

    // Act
    const verdict = latestVerdict(dev, "F2");

    // Assert
    strictEqual(verdict, null);
  });
});

describe("auditsOf", () => {
  it("counts the audits of the batch", () => {
    // Arrange
    const dev = audited(GAPS, VALID);

    // Act
    const audits = auditsOf(dev, "F1");

    // Assert
    strictEqual(audits, 2);
  });

  it("counts none for a batch not audited", () => {
    // Arrange
    const dev = NOT_AUDITED;

    // Act
    const audits = auditsOf(dev, "F1");

    // Assert
    strictEqual(audits, 0);
  });
});

describe("auditsAtLaunch", () => {
  for (const c of LAUNCH_DETAILS) {
    it(`reads ${c.audits} off ${JSON.stringify(c.detail)}`, () => {
      // Arrange
      const { detail } = c;

      // Act
      const audits = auditsAtLaunch(detail);

      // Assert
      strictEqual(audits, c.audits);
    });
  }

  it("reads the count the launch writes", () => {
    // Arrange
    const detail = auditsDetail(4);

    // Act
    const audits = auditsAtLaunch(detail);

    // Assert
    strictEqual(audits, 4);
  });
});

describe("mergedOf", () => {
  it("names each merged batch once, with its last commit", () => {
    // Arrange
    const entries = LOG;

    // Act
    const merged = mergedOf(entries);

    // Assert
    deepStrictEqual(merged, [{ batch: "F1", hash: "2222222" }]);
  });
});

describe("everyDone", () => {
  it("lists the batches in the plan's order, no commit for one the log does not name", () => {
    // Arrange
    const merged = [{ batch: "F2", hash: "2222222" }];

    // Act
    const all = everyDone(["F1", "F2"], merged);

    // Assert
    deepStrictEqual(all, [{ batch: "F1", hash: "" }, { batch: "F2", hash: "2222222" }]);
  });
});
