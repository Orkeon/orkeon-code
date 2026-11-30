// The git checkouts of the opened folder (ADR 0054): the folder itself when it is the root of a work tree, else
// the repositories in its direct subfolders. A step of the dev chain runs against one of them. Pure.
import { WORKSPACE } from "../vfs.ts";

/** One checkout: its VFS root and its name, the subfolder's ("" for the opened folder itself). */
export interface CheckoutRoot { vfs: string; name: string }

/** The opened folder as one checkout, or the repositories of its direct subfolders. */
export type Checkouts =
  | { kind: "single"; roots: [CheckoutRoot] }
  | { kind: "multi"; roots: CheckoutRoot[] };

/** The opened folder as the one checkout: every step behaves as before ADR 0054. */
export const WORKSPACE_ROOT: CheckoutRoot = { vfs: WORKSPACE, name: "" };

/** The checkout named by a direct subfolder of the opened folder. */
export const subfolderRoot = (name: string): CheckoutRoot => ({ vfs: `${WORKSPACE}/${name}`, name });

/** The build outputs of the repositories of a folder of several, each a path from the opened folder under its
 *  repository's folder: `app/dist`. */
export function repositoryBuildOutputs(repositories: ReadonlyArray<{ name: string; buildOutputs: readonly string[] }>): string[] {
  return repositories.flatMap((r) => r.buildOutputs
    .map((b) => b.replace(/^\.?\/+|\/+$/g, ""))
    .filter((b) => b !== "")
    .map((b) => `${r.name}/${b}`));
}
