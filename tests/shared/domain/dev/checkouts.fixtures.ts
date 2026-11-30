// The checkouts the helpers are tested on: the opened folder alone, and a parent of two repositories.
import type { CheckoutRoot } from "../../../../src/shared/domain/dev/checkouts.ts";
import { WORKSPACE_ROOT, subfolderRoot } from "../../../../src/shared/domain/dev/checkouts.ts";

export const APP = subfolderRoot("app");
export const LIB = subfolderRoot("lib");
export const TWO_REPOSITORIES: CheckoutRoot[] = [APP, LIB];

export interface RepoOfPathCase { name: string; roots: CheckoutRoot[]; path: string; expected: CheckoutRoot | null }
export const REPO_OF_PATH_CASES: RepoOfPathCase[] = [
  { name: "gives the opened folder for any path when it is the one checkout", roots: [WORKSPACE_ROOT], path: "lib/src/a.ts", expected: WORKSPACE_ROOT },
  { name: "gives the repository the first segment names", roots: TWO_REPOSITORIES, path: "lib/src/a.ts", expected: LIB },
  { name: "reads a path that starts with ./", roots: TWO_REPOSITORIES, path: "./app/README.md", expected: APP },
  { name: "gives none for a path outside every repository", roots: TWO_REPOSITORIES, path: "notes/a.md", expected: null },
];

export interface RelativeCase { name: string; root: CheckoutRoot; path: string; expected: string }
export const RELATIVE_CASES: RelativeCase[] = [
  { name: "keeps a path of the opened folder's own checkout", root: WORKSPACE_ROOT, path: "app/src/a.ts", expected: "app/src/a.ts" },
  { name: "drops the repository's folder from a path inside it", root: APP, path: "app/src/a.ts", expected: "src/a.ts" },
  { name: "keeps a path outside the repository as given", root: APP, path: "lib/src/a.ts", expected: "lib/src/a.ts" },
];
