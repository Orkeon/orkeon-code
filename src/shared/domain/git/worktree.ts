// A batch's worktree: its name, where it lives - `<checkout>/.orkeon/worktrees/<name>`, the checkout being /workspace
// or, in a folder of several repositories, the batch's repository (ADR 0054), already under the project's mount and
// never under `.claude/` (the harness's) - and the git command lines that create, inspect and remove it. The shell
// runs in the checkout, so git is given the path relative to it; the
// absolute VFS path is the working root a batch's agent runs under (a parallel /dev-batches). The worktree is
// created with `--relative-paths` (git 2.48 and later): otherwise git writes the host's absolute path of the main
// git dir into the worktree's `.git` file, a path that does not exist in the runtime's sandbox, where the mounts sit
// at virtual paths (Orkeon/orkeon#188). An older git refuses the option, and its own message is the refusal. Pure.
import { shellQuote } from "./close.ts";
import { WORKSPACE } from "../vfs.ts";

export const WORKTREES_FOLDER = ".orkeon/worktrees";
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export interface WorktreePlace {
  name: string;
  /** For git, relative to the repository it is a worktree of (/workspace, or a subfolder's in a folder of several). */
  path: string;
  /** The VFS path: the batch's working root. */
  root: string;
}

/** The place of worktree `name` in the repository at `repository` (a VFS path, /workspace by default); null for a
 *  name that is not one folder (`/`, `..`, a leading `-` or `.`). */
export function worktreePlace(name: string, repository: string = WORKSPACE): WorktreePlace | null {
  if (!NAME.test(name) || name.includes("..")) return null;
  const path = `${WORKTREES_FOLDER}/${name}`;
  return { name, path, root: `${repository}/${path}` };
}

/** A batch's worktree: `<code>-F<n>`. */
export const batchWorktreeName = (code: string, batch: string): string => `${code}-${batch}`;
/** A batch's branch, never pushed: `batches/<code>/F<n>`. */
export const batchBranch = (code: string, batch: string): string => `batches/${code}/${batch}`;

export const gitBranchExists = (branch: string): string => `git rev-parse --verify --quiet ${shellQuote(`refs/heads/${branch}`)}`;
export const gitWorktreeAdd = (path: string, branch: string, base: string): string =>
  `git worktree add --relative-paths -b ${shellQuote(branch)} ${shellQuote(path)} ${shellQuote(base)}`;
export const gitIsIgnored = (path: string): string => `git check-ignore -q ${shellQuote(path)}`;
/** The name of the path `gitIsIgnoredFolder` asks about under a folder. */
export const IGNORE_PROBE_NAME = "_";
/** `git check-ignore` of a path under `folder`: a folder absent from the checkout (the work folder in a repository of
 *  a folder of several) matches no dir-only pattern (`todo/`) itself, while a path under it does. */
export const gitIsIgnoredFolder = (folder: string): string => gitIsIgnored(`${folder.replace(/\/+$/, "")}/${IGNORE_PROBE_NAME}`);
/** The name of the repository at the VFS path `repository` (its last segment). */
export const repositoryName = (repository: string): string => repository.slice(repository.lastIndexOf("/") + 1);
export const gitWorktreeHead = (path: string): string => `git -C ${shellQuote(path)} symbolic-ref -q HEAD`;
export const gitWorktreeStatus = (path: string): string => `git -C ${shellQuote(path)} status --porcelain --untracked-files=all`;
export const gitIsMergedInto = (branch: string, into: string): string =>
  `git merge-base --is-ancestor ${shellQuote(`refs/heads/${branch}`)} ${shellQuote(into)}`;
export const gitCommitsNotIn = (branch: string, into: string): string =>
  `git rev-list --count ${shellQuote(`refs/heads/${branch}`)} --not ${shellQuote(into)}`;
// Never `--force`: git itself refuses a worktree with changes the status check missed.
export const gitWorktreeRemove = (path: string): string => `git worktree remove ${shellQuote(path)}`;
export const gitBranchDelete = (branch: string): string => `git branch -d ${shellQuote(branch)}`;
