// The demo work folder the plan parsers are tested over, and the sheets written inline.
import { readFileSync } from "node:fs";
import type { PlanBatch } from "../../../../src/shared/domain/dev/plan-format.ts";

/** A file of the demo work folder. */
export const demoFile = (name: string): string =>
  readFileSync(new URL(`../../../fixtures/dev/workbench/demo/${name}`, import.meta.url), "utf8");

/** An Assumptions table, then an older list line, then a Decisions table whose row is no assumption. */
export const ASSUMPTIONS_SHEET =
  "## Assumptions\n| # | Assumption | To be validated by |\n|---|---|---|\n| H1 | mean is exported | its red test |\n"
  + "- H2 — a named export — to be validated by the user\n\n## Decisions\n| H9 | not one | x |\n";

/** An Assumptions table without a row. */
export const EMPTY_ASSUMPTIONS_SHEET = "## Assumptions\n| # | Assumption | To be validated by |\n|---|---|---|\n";

/** A plan of two batches, F1 naming the repository `app`, F2 naming none. */
export const PLAN_WITH_REPOSITORIES = [
  "# DEMO-PLAN — Two repositories", "", "## 2. Batches", "",
  "### Batch F1 — Client — open", "**Repository**: app", "- [ ] 1. Add the call", "",
  "### Batch F2 — Server — open", "- [ ] 1. Add the route", "",
].join("\n");

/** A batch sheet whose `## Intent` names the repository `lib`. */
export const SHEET_WITH_REPOSITORY = [
  "# DEMO-PLAN-F2 — Server", "", "## Intent", "**Depends on**: none", "**Repository**: lib", "",
].join("\n");

/** A plan whose batch F1 has two repository lines, app then lib. */
export const PLAN_WITH_TWO_REPOSITORY_LINES = [
  "# DEMO-PLAN — Two repositories", "", "## 2. Batches", "",
  "### Batch F1 — Client — open", "**Repository**: app", "**Repository**: lib", "- [ ] 1. Add the call", "",
].join("\n");

/** A batch sheet whose `## Intent` has two repository lines, lib then app. */
export const SHEET_WITH_TWO_REPOSITORY_LINES = [
  "# DEMO-PLAN-F2 — Server", "", "## Intent", "**Repository**: lib", "**Repository**: app", "",
].join("\n");

export interface RepositoryProblemCase { name: string; repositories: Array<string | undefined>; names: string[]; expected: string[] }
export const REPOSITORY_PROBLEM_CASES: RepositoryProblemCase[] = [
  { name: "accepts a plan of one checkout whose batches name no repository", repositories: [undefined], names: [], expected: [] },
  { name: "refuses a repository line in a plan of one checkout", repositories: ["app"], names: [], expected: ["batch F1 names a repository, but the opened folder is one checkout: remove the **Repository**: line"] },
  { name: "accepts batches that each name a repository of the folder", repositories: ["app", "lib"], names: ["app", "lib"], expected: [] },
  { name: "refuses a batch that names no repository when the folder holds several", repositories: ["app", undefined], names: ["app", "lib"], expected: ["batch F2 names no repository: name the one it changes on a **Repository**: line, one of app, lib"] },
  { name: "refuses a batch that names a repository the folder does not hold", repositories: ["web"], names: ["app", "lib"], expected: ["batch F1 names repository 'web', which is not one of app, lib"] },
];

export interface SheetRepositoryCase { name: string; sheet: string | undefined; expected: string[] }
/** A plan whose F1 names `app`, against the repository its sheet names (none for undefined). */
export const SHEET_REPOSITORY_CASES: SheetRepositoryCase[] = [
  { name: "accepts a sheet that names its batch's repository", sheet: "app", expected: [] },
  { name: "accepts a sheet that names no repository", sheet: undefined, expected: [] },
  { name: "refuses a sheet whose repository is not its batch's in the plan", sheet: "lib", expected: ["batch F1's sheet names repository 'lib', which is not the plan's 'app': write the plan's on the sheet"] },
];

/** The batches of a plan, F1, F2…, each with the repository given (none for undefined). */
export const batchesNaming = (repositories: Array<string | undefined>): PlanBatch[] =>
  repositories.map((repository, i) => ({
    id: `F${i + 1}`, name: `Batch ${i + 1}`, state: { kind: "open" }, steps: [], line: 10 * (i + 1),
    ...(repository === undefined ? {} : { repository }),
  }));
