// Which checkouts the opened folder holds (ADR 0054): the folder itself when git reports it as the top of a work
// tree; else, when git reports no work tree there, the direct subfolders that are each the top of their own. A
// folder inside a larger work tree is refused as before. It lists one folder and runs git; it writes nothing.
import type { Files, Shell } from "../ports.ts";
import type { CheckoutRoot, Checkouts } from "../../domain/dev/checkouts.ts";
import { WORKSPACE_ROOT, subfolderRoot } from "../../domain/dev/checkouts.ts";
import { shellQuote } from "../../domain/git/close.ts";
import { WORKSPACE } from "../../domain/vfs.ts";
import { GIT_TOPLEVEL } from "./resolve-work-folder.ts";
import { NO_WORK_TREE, batchRunsInItsRepository, noRepositoryInSubfolders, runFromCheckout } from "./messages.ts";

/** At most this many subfolders are probed: a parent of repositories, not a home folder. */
export const MAX_PROBED_FOLDERS = 50;

/** The entries listed to find them: the runtime counts the files first, so the cap is wider than the probe. */
export const MAX_LISTED_ENTRIES = 1000;

/** `git -C '<sub>' rev-parse --show-toplevel`, run from the opened folder. */
export const gitToplevelOf = (subfolder: string): string => `git -C ${shellQuote(subfolder)} rev-parse --show-toplevel`;

async function toplevel(shell: Pick<Shell, "run">, command: string): Promise<string> {
  try {
    const r = await shell.run(command);
    return r.exitCode === 0 ? r.stdout.trim() : "";
  } catch {
    return "";
  }
}

/** The checkouts of the opened folder, or the refusal naming why none applies. */
export async function resolveCheckouts(
  step: string, shell: Pick<Shell, "run">, files: Pick<Files, "folders">,
): Promise<Checkouts | { refused: string }> {
  const top = await toplevel(shell, GIT_TOPLEVEL);
  if (top === WORKSPACE) return { kind: "single", roots: [WORKSPACE_ROOT] };
  if (top !== "") return { refused: runFromCheckout(step, WORKSPACE, top) };
  let names: string[];
  try {
    names = await files.folders(WORKSPACE, MAX_LISTED_ENTRIES);
  } catch {
    names = [];
  }
  const roots: CheckoutRoot[] = [];
  const visible = names.map((n) => n.replace(/\/+$/, "")).filter((n) => n !== "" && !n.startsWith(".")).sort();
  for (const name of visible.slice(0, MAX_PROBED_FOLDERS)) {
    const root = subfolderRoot(name);
    if (await toplevel(shell, gitToplevelOf(name)) === root.vfs) roots.push(root);
  }
  if (roots.length === 0) return { refused: noRepositoryInSubfolders(step, WORKSPACE, NO_WORK_TREE) };
  return { kind: "multi", roots };
}

/** The refusal of a step that runs one batch (/dev-implement, /dev-verify) typed in a folder of several
 *  repositories: there a batch runs under a worktree of its repository, which /dev-batches makes (ADR 0054). Null
 *  in one checkout, and wherever the step's own checks decide. The refusal names the work code when it is known. */
export async function batchStepRefusal(
  step: string, shell: Pick<Shell, "run">, files: Pick<Files, "folders">, code: string | null = null,
): Promise<string | null> {
  const checkouts = await resolveCheckouts(step, shell, files);
  return "kind" in checkouts && checkouts.kind === "multi" ? batchRunsInItsRepository(step, code) : null;
}
