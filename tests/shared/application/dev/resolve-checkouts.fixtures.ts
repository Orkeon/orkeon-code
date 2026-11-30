// The subfolders the probe cap is tested on: more repositories than are probed, named so their order is their index.
import { MAX_PROBED_FOLDERS } from "../../../../src/shared/application/dev/resolve-checkouts.ts";

/** Ten repositories more than the probe takes: r00, r01, … */
export const MORE_THAN_PROBED: string[] = Array.from({ length: MAX_PROBED_FOLDERS + 10 }, (_, i) => `r${String(i).padStart(2, "0")}`);
