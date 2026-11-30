// The preflight of a /dev-batches run, before it launches a batch: one line per check. The plan read
// without format problems, a sheet for every batch not done, an order the dependencies allow, git's
// identity (each batch's close commits) and a current branch. A ✗ stops the run before any launch; a
// tree changed outside the work folder and `.orkeon/` is a ⚠ only (a close commits the files its batch
// touched, by name), and so is a status git could not give, never read as a clean tree. The plan's facts
// come read; git is asked here.
import type { Shell } from "../ports.ts";
import { gitReason, readIdentity, runGit } from "../git/commit-files.ts";
import { GIT_CURRENT_BRANCH_COMMAND, GIT_STATUS_COMMAND, changedPaths } from "../../domain/git/close.ts";
import {
  BRANCH_NONE, PLAN_NONE, SHEETS_OK, branchOk, changesOutsideWorkFolder, gitPreflightFailed, identityMissing, identityOk, noSheetFor,
  treeStatusFailed,
} from "./messages.ts";

export interface PreflightInput {
  /** The plan as the user reads it, `workbench/demo/DEMO-PLAN.md`; null when the code has none. */
  planShown: string | null;
  /** The format problems read in the plan and its sheets. */
  problems: readonly string[];
  batches: number;
  /** The batches not done that have no sheet. */
  missingSheets: readonly string[];
  /** The order the dependencies allow, or why there is none. */
  order: { ok: true; order: readonly string[] } | { ok: false; problem: string };
  /** The work folder, relative to the checkout: its changes are the workflow's own. */
  workFolder: string;
  /** In a folder of several repositories, those the plan's batches change, each with its shell: git is checked in
   *  each, its lines naming it (ADR 0054). Absent: the one checkout, with `deps.shell`. */
  repositories?: ReadonlyArray<{ name: string; shell: Pick<Shell, "run"> }>;
}

export interface PreflightResult { ok: boolean; lines: string[] }

const MAX_LISTED = 5;

function listed(items: readonly string[]): string {
  return items.length <= MAX_LISTED ? items.join(", ") : `${items.slice(0, MAX_LISTED).join(", ")} and ${items.length - MAX_LISTED} more`;
}

export async function preflight(deps: { shell: Pick<Shell, "run"> }, input: PreflightInput): Promise<PreflightResult> {
  const lines: string[] = [];
  let ok = true;
  const fail = (line: string): void => { ok = false; lines.push(`preflight ✗ ${line}`); };

  if (input.planShown === null) fail(PLAN_NONE);
  else if (input.problems.length > 0) fail(`plan: ${input.problems.length} format problem(s): ${listed(input.problems)}`);
  else lines.push(`preflight ✓ plan: ${input.planShown} (${input.batches} batch(es))`);

  if (input.missingSheets.length > 0) fail(noSheetFor(input.missingSheets.join(", ")));
  else lines.push(SHEETS_OK);

  if (!input.order.ok) fail(`order: ${input.order.problem}`);
  else lines.push(`preflight ✓ order: ${input.order.order.join(" → ") || "(no batch)"}`);

  const checkouts = input.repositories ?? [{ name: undefined, shell: deps.shell }];
  for (const repo of checkouts) {
    const git = await gitChecks(repo.shell, input.workFolder, repo.name);
    if (!git.ok) ok = false;
    lines.push(...git.lines);
  }
  return { ok, lines };
}

/** git's part of the preflight in one checkout: the identity, the branch, the changes outside the work folder; each
 *  line names `repository` in a folder of several. */
async function gitChecks(shell: Pick<Shell, "run">, workFolder: string, repository: string | undefined): Promise<PreflightResult> {
  const lines: string[] = [];
  let ok = true;
  const fail = (line: string): void => { ok = false; lines.push(gitPreflightFailed(line, repository)); };
  const identity = await readIdentity(shell);
  // A Bubblewrap shell runs with HOME=/tmp and a cleared environment: only the repository's own
  // configuration reaches git there, so the hint names it.
  if (!identity.ok) {
    fail(identityMissing(identity.detail));
  }
  else lines.push(identityOk(identity.ident.name, identity.ident.email, repository));

  const branch = await runGit(shell, GIT_CURRENT_BRANCH_COMMAND);
  const name = branch.exitCode === 0 ? branch.stdout.trim() : "";
  if (name === "") fail(BRANCH_NONE);
  else lines.push(branchOk(name, repository));

  const status = await runGit(shell, GIT_STATUS_COMMAND);
  if (status.exitCode !== 0) {
    lines.push(treeStatusFailed(gitReason(status), repository));
  } else {
    const work = workFolder.replace(/\/+$/, "");
    const own = (p: string): boolean => p === work || p.startsWith(`${work}/`) || p.startsWith(".orkeon/");
    const others = changedPaths(status.stdout).filter((p) => !own(p));
    if (others.length > 0) {
      lines.push(changesOutsideWorkFolder(others.length, listed(others), repository));
    }
  }
  return { ok, lines };
}
