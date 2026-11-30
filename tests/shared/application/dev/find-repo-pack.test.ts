// Unit tests for the repository pack lookup. Run:
//   node --test tests/shared/application/dev/find-repo-pack.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";

import { FakeFiles } from "../../../support/doubles/fake-files.ts";
import {
  HARNESS_PACKS_DIR, ORKEON_PACK_PATH, buildOutputsOf, findRepoPack, repositoryPacks,
} from "../../../../src/shared/application/dev/find-repo-pack.ts";
import { besideHarnessPack, buildOutputsOfAppAndLib, harnessPack, packsOfParentAndApp } from "./find-repo-pack.fixtures.ts";
import { WORKSPACE_ROOT, subfolderRoot } from "../../../../src/shared/domain/dev/checkouts.ts";
import type { Checkouts } from "../../../../src/shared/domain/dev/checkouts.ts";

describe("findRepoPack", () => {
  it("prefers .orkeon/repo.yaml over a harness pack", async () => {
    // Arrange
    const files = besideHarnessPack("layout:\n  work: own/tasks\n");

    // Act
    const r = await findRepoPack(files);

    // Assert
    strictEqual(r.found?.origin, "orkeon");
    strictEqual(r.found?.path, ORKEON_PACK_PATH);
    strictEqual(r.found?.shown, ".orkeon/repo.yaml");
    strictEqual(r.found?.pack.layout.work, "own/tasks");
    deepStrictEqual(r.warnings, []);
    deepStrictEqual(files.reads, [ORKEON_PACK_PATH]);
  });

  it("falls back to the repo-* pack of the harness", async () => {
    // Arrange
    const files = new FakeFiles();
    files.listings.set(HARNESS_PACKS_DIR, ["quality", "repo-orkeon"]);
    files.files.set(harnessPack("repo-orkeon"), "layout:\n  work: backstage/tasks\n");

    // Act
    const r = await findRepoPack(files);

    // Assert
    strictEqual(r.found?.origin, "harness");
    strictEqual(r.found?.shown, ".claude/harness/packs/repo-orkeon/references/repo.yaml");
    strictEqual(r.found?.pack.layout.work, "backstage/tasks");
    deepStrictEqual(r.warnings, []);
  });

  it("finds no pack when neither exists", async () => {
    // Arrange
    const files = new FakeFiles();

    // Act
    const r = await findRepoPack(files);

    // Assert
    deepStrictEqual(r, { found: null, warnings: [] });
  });

  it("treats a listing that throws as no harness pack", async () => {
    // Arrange
    const files = new FakeFiles();
    files.listFailure = new Error("outside the mounts");

    // Act
    const r = await findRepoPack(files);

    // Assert
    deepStrictEqual(r, { found: null, warnings: [] });
  });

  it("reads the first of several repo-* packs in sorted order, and warns", async () => {
    // Arrange
    const files = new FakeFiles();
    files.listings.set(HARNESS_PACKS_DIR, ["repo-b", "dev", "repo-a"]);
    files.files.set(harnessPack("repo-a"), "contrib:\n  branch: a\n");
    files.files.set(harnessPack("repo-b"), "contrib:\n  branch: b\n");

    // Act
    const r = await findRepoPack(files);

    // Assert
    strictEqual(r.found?.pack.contrib.branch, "a");
    deepStrictEqual(r.warnings, [
      "several repository packs are deployed (repo-a, repo-b): .claude/harness/packs/repo-a/references/repo.yaml is read",
    ]);
  });

  it("ignores a .orkeon pack that does not parse, and reads no harness pack", async () => {
    // Arrange
    const files = besideHarnessPack("layout:\n  work: a\n  work: b\n");

    // Act
    const r = await findRepoPack(files);

    // Assert
    strictEqual(r.found, null);
    deepStrictEqual(r.warnings, [".orkeon/repo.yaml:3: a duplicate key 'work': the repository pack is ignored"]);
    deepStrictEqual(files.reads, [ORKEON_PACK_PATH]);
  });

  it("warns on a pack that cannot be read, with the first line of the error", async () => {
    // Arrange
    const files = besideHarnessPack(null);
    files.readErrors.set(ORKEON_PACK_PATH, new Error("permission denied\nmore detail"));

    // Act
    const r = await findRepoPack(files);

    // Assert
    strictEqual(r.found, null);
    deepStrictEqual(r.warnings, [".orkeon/repo.yaml cannot be read (permission denied): no repository pack is used"]);
    deepStrictEqual(files.reads, [ORKEON_PACK_PATH]);
  });

  it("turns each issue of the pack into a warning", async () => {
    // Arrange
    const files = new FakeFiles();
    files.files.set(ORKEON_PACK_PATH, "commands:\n  test: [a]\n");

    // Act
    const r = await findRepoPack(files);

    // Assert
    deepStrictEqual(r.found?.issues, [{ key: "commands.test", message: "expected a string, found a list" }]);
    deepStrictEqual(r.warnings, [".orkeon/repo.yaml: commands.test: expected a string, found a list"]);
  });

  it("reads the pack of the repository it is given rather than the opened folder's", async () => {
    // Arrange
    const files = packsOfParentAndApp();

    // Act
    const r = await findRepoPack(files, subfolderRoot("app"));

    // Assert
    strictEqual(r.found?.path, "/workspace/app/.orkeon/repo.yaml");
    strictEqual(r.found?.pack.layout.work, "app/tasks");
  });
});

describe("buildOutputsOf", () => {
  it("puts each repository's build outputs under its folder in a folder of several", async () => {
    // Arrange
    const files = buildOutputsOfAppAndLib();
    const checkouts: Checkouts = { kind: "multi", roots: [subfolderRoot("app"), subfolderRoot("lib")] };
    const packs = await repositoryPacks(files, checkouts, []);

    // Act
    const outputs = buildOutputsOf(null, packs);

    // Assert
    deepStrictEqual(outputs, ["app/dist"]);
  });

  it("gives the opened folder's pack's build outputs in one checkout", async () => {
    // Arrange
    const files = buildOutputsOfAppAndLib();
    const single = (await findRepoPack(files)).found?.pack ?? null;

    // Act
    const outputs = buildOutputsOf(single, []);

    // Assert
    deepStrictEqual(outputs, ["out"]);
  });
});

describe("repositoryPacks", () => {
  it("reads no repository pack in one checkout", async () => {
    // Arrange
    const files = buildOutputsOfAppAndLib();
    const checkouts: Checkouts = { kind: "single", roots: [WORKSPACE_ROOT] };

    // Act
    const packs = await repositoryPacks(files, checkouts, []);

    // Assert
    deepStrictEqual(packs, []);
  });
});
