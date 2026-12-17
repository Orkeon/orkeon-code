// The paths normalisePath is tested on.
import { WORKSPACE } from "../../../src/shared/domain/vfs.ts";

/** Paths and their normalised form. */
export const NORMALISED: ReadonlyArray<[path: string, normal: string]> = [
  [`${WORKSPACE}/./src//x.ts`, `${WORKSPACE}/src/x.ts`],
  [`${WORKSPACE}/tests/../src/x.ts`, `${WORKSPACE}/src/x.ts`],
  ["./src/x.ts", "src/x.ts"],
  ["../x", "../x"],
  ["/../workspace/x", `${WORKSPACE}/x`],
  ["./", "."],
];
