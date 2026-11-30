// Two real git repositories, app and lib, side by side in a temporary folder that plays /workspace, with a plain
// folder notes beside them; a FakeShell whose answer runs each command with bash there, /workspace spelled as that
// folder both ways, as the runtime maps it.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import { FakeFiles } from "../support/doubles/fake-files.ts";
import { FakeShell } from "../support/doubles/fake-shell.ts";
import { WORKSPACE } from "../../src/shared/domain/vfs.ts";
import { batchBranch, batchWorktreeName } from "../../src/shared/domain/git/worktree.ts";

export const REPOSITORIES = ["app", "lib"] as const;
export const CODE = "demo";
const IDENTITY = "-c user.name=Ada -c user.email=ada@example.org";

export interface World { dir: string; shell: FakeShell; files: FakeFiles; dispose(): void }

const bash = (cwd: string, command: string) => spawnSync("bash", ["-c", command], { cwd, encoding: "utf-8" });

/** A plan of two batches, F1 in lib then F2 in app, as `/dev-plan` writes it in a folder of several. */
export const PLAN_OF_TWO_REPOSITORIES = readFileSync(new URL("../fixtures/dev/multi-repo/DEMO-PLAN.md", import.meta.url), "utf8");

/** The folder: app and lib each a repository on main with one commit and .orkeon/ excluded, notes a plain folder. */
export function twoRepositories(): World {
  const dir = mkdtempSync(join(tmpdir(), "multi-repo-"));
  for (const name of REPOSITORIES) {
    const repo = join(dir, name);
    mkdirSync(repo);
    writeFileSync(join(repo, "README.md"), `${name}\n`);
    const r = bash(repo, `git init -q -b main && echo .orkeon/ >> .git/info/exclude && git add README.md && git ${IDENTITY} commit -q -m init`);
    if (r.status !== 0) throw new Error(r.stderr);
  }
  mkdirSync(join(dir, "notes"));
  const shell = new FakeShell();
  shell.answer = (command) => {
    const r = bash(dir, command.split(WORKSPACE).join(dir));
    return { exitCode: r.status ?? -1, stdout: r.stdout.split(dir).join(WORKSPACE), stderr: r.stderr };
  };
  const files = new FakeFiles();
  files.folderListings.set(WORKSPACE, [...REPOSITORIES, "notes"]);
  return { dir, shell, files, dispose: () => rmSync(dir, { recursive: true, force: true }) };
}

/** The worktree of batch F1 of `repository`, its branch from main, one commit in it adding `<repository>.txt`. */
export function committedBatch(world: World, repository: string): { name: string; branch: string } {
  const name = batchWorktreeName(CODE, "F1");
  const branch = batchBranch(CODE, "F1");
  const wt = `.orkeon/worktrees/${name}`;
  const r = bash(join(world.dir, repository),
    `git worktree add -q -b ${branch} ${wt} main && echo x > ${wt}/${repository}.txt && git -C ${wt} add . && git -C ${wt} ${IDENTITY} commit -q -m batch`);
  if (r.status !== 0) throw new Error(r.stderr);
  return { name, branch };
}

/** committedBatch(), merged into main by git itself. */
export function mergedBatch(world: World, repository: string): { name: string; branch: string } {
  const batch = committedBatch(world, repository);
  const r = bash(join(world.dir, repository), `git merge -q --ff-only ${batch.branch}`);
  if (r.status !== 0) throw new Error(r.stderr);
  return batch;
}

/** The files main tracks in `repository`. */
export const filesOnMain = (world: World, repository: string): string[] =>
  bash(join(world.dir, repository), "git ls-tree --name-only main").stdout.split("\n").filter((l) => l !== "");

/** The worktrees git lists in `repository`. */
export const worktreesOf = (world: World, repository: string): number =>
  bash(join(world.dir, repository), "git worktree list --porcelain").stdout.split("\n").filter((l) => l.startsWith("worktree ")).length;
