// The subfolders the probe cap is tested on: more repositories than are probed, named so their order is their index;
// the opened folders a batch step is typed in, and its answer in each.
import { MAX_PROBED_FOLDERS } from "../../../../src/shared/application/dev/resolve-checkouts.ts";
import { batchRunsInItsRepository } from "../../../../src/shared/application/dev/messages.ts";
import { openedFolder, parentOf } from "../../../support/fixtures/opened-folders.ts";
import type { OpenedFolder } from "../../../support/fixtures/opened-folders.ts";

/** Ten repositories more than the probe takes: r00, r01, … */
export const MORE_THAN_PROBED: string[] = Array.from({ length: MAX_PROBED_FOLDERS + 10 }, (_, i) => `r${String(i).padStart(2, "0")}`);

/** A repository named with a space and a quote, and the probe it gets, quoted for the shell by hand. */
export const ODD_NAME = "app's copy";
export const ODD_NAME_PROBE = "git -C 'app'\\''s copy' rev-parse --show-toplevel";

export interface BatchStepCase { name: string; folder: () => OpenedFolder; code: string | null; expected: string | null }

/** A batch step typed in a folder of several, in one checkout, and where the checkouts are refused. */
export const BATCH_STEP_CASES: readonly BatchStepCase[] = [
  { name: "refuses a batch step in a folder of several, naming the work code", folder: () => parentOf(["app", "lib"]), code: "prune", expected: batchRunsInItsRepository("dev-implement", "prune") },
  { name: "refuses a batch step in a folder of several, the code unknown", folder: () => parentOf(["app"]), code: null, expected: batchRunsInItsRepository("dev-implement", null) },
  { name: "lets a batch step run in one checkout", folder: () => openedFolder("/workspace"), code: "prune", expected: null },
  { name: "leaves a folder inside a larger checkout to the step's own checks", folder: () => openedFolder("/elsewhere"), code: "prune", expected: null },
  { name: "leaves a folder with no checkout to the step's own checks", folder: () => parentOf([]), code: "prune", expected: null },
];
