// The dev chain's git over a real folder of two repositories, no LLM (ADR 0054): the repositories found under the
// opened folder, then in each one the batch worktree created, merged into main and removed through the shell rooted
// in that repository. Run:
//   node --test tests/scripts/multi-repo-git.test.ts
import { after, describe, it } from "node:test";
import { deepStrictEqual, ok, strictEqual } from "node:assert";

import { resolveCheckouts } from "../../src/shared/application/dev/resolve-checkouts.ts";
import { rootedShell } from "../../src/shared/application/dev/rooted-shell.ts";
import { createBatchWorktree, mergeValidBatch, removeBatchWorktree } from "../../src/shared/application/git/batch-worktree.ts";
import { subfolderRoot } from "../../src/shared/domain/dev/checkouts.ts";
import { batchRepositoryProblems, parseGlobalPlan } from "../../src/shared/domain/dev/plan-format.ts";
import { batchBranch, batchWorktreeName } from "../../src/shared/domain/git/worktree.ts";
import { CODE, PLAN_OF_TWO_REPOSITORIES, REPOSITORIES, committedBatch, filesOnMain, mergedBatch, twoRepositories, worktreesOf } from "./multi-repo-git.fixtures.ts";
import type { World } from "./multi-repo-git.fixtures.ts";

const worlds: World[] = [];
const world = (): World => {
  const w = twoRepositories();
  worlds.push(w);
  return w;
};
after(() => worlds.forEach((w) => w.dispose()));

describe("a folder of several repositories, over real git", () => {
  it("finds the repositories under the opened folder, not the plain folder beside them", async () => {
    // Arrange
    const w = world();

    // Act
    const checkouts = await resolveCheckouts("dev-batches", w.shell, w.files);

    // Assert
    deepStrictEqual(checkouts, { kind: "multi", roots: REPOSITORIES.map(subfolderRoot) });
  });

  it("accepts a plan whose batches each name a repository git finds under the folder", async () => {
    // Arrange
    const w = world();
    const checkouts = await resolveCheckouts("dev-batches", w.shell, w.files);
    const names = "roots" in checkouts ? checkouts.roots.map((r) => r.name) : [];
    const plan = parseGlobalPlan(PLAN_OF_TWO_REPOSITORIES);

    // Act
    const problems = batchRepositoryProblems(plan, names);

    // Assert
    deepStrictEqual({ repositories: plan.batches.map((b) => b.repository), problems }, { repositories: ["lib", "app"], problems: [] });
  });

  for (const repository of REPOSITORIES) {
    it(`creates a batch worktree in ${repository}, on a branch of its own`, async () => {
      // Arrange
      const w = world();

      // Act
      const made = await createBatchWorktree(rootedShell(w.shell, subfolderRoot(repository)), {
        name: batchWorktreeName(CODE, "F1"), branch: batchBranch(CODE, "F1"), base: "main",
      });

      // Assert
      ok(made.ok, made.line);
      strictEqual(worktreesOf(w, repository), 2);
    });

    it(`merges a valid batch into main of ${repository} alone`, async () => {
      // Arrange
      const w = world();
      const batch = committedBatch(w, repository);
      const other = REPOSITORIES.find((r) => r !== repository)!;

      // Act
      const merged = await mergeValidBatch(rootedShell(w.shell, subfolderRoot(repository)), {
        batch: "F1", verdict: "VALID", branch: batch.branch, workBranch: "main", name: batch.name,
      });

      // Assert
      ok(merged.merged, merged.line);
      deepStrictEqual([filesOnMain(w, repository).includes(`${repository}.txt`), filesOnMain(w, other).includes(`${repository}.txt`)], [true, false]);
    });

    it(`removes a merged batch's worktree and branch in ${repository}`, async () => {
      // Arrange
      const w = world();
      const batch = mergedBatch(w, repository);

      // Act
      const removed = await removeBatchWorktree(rootedShell(w.shell, subfolderRoot(repository)), { name: batch.name, branch: batch.branch, into: "main" });

      // Assert
      ok(removed.ok, removed.line);
      strictEqual(worktreesOf(w, repository), 1);
    });
  }
});
