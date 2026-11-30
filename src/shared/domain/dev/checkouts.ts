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

/** The names of the repositories, [] for a single checkout. */
export const repositoryNames = (checkouts: Checkouts): string[] =>
  checkouts.kind === "single" ? [] : checkouts.roots.map((r) => r.name);

/** The checkout a path relative to the opened folder lies in: the single one, or the one its first segment names;
 *  null when no repository holds it. */
export function repoOfPath(roots: readonly CheckoutRoot[], workspacePath: string): CheckoutRoot | null {
  if (roots.length === 1 && roots[0].name === "") return roots[0];
  const first = workspacePath.replace(/^\.\//, "").split("/")[0];
  return roots.find((r) => r.name === first) ?? null;
}

/** A path relative to the opened folder made relative to `root`; a path outside it is left as given. */
export function relativeToRoot(root: CheckoutRoot, workspacePath: string): string {
  if (root.name === "") return workspacePath;
  const p = workspacePath.replace(/^\.\//, "");
  return p.startsWith(`${root.name}/`) ? p.slice(root.name.length + 1) : p;
}
