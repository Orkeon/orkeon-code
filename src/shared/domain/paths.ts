// A path read by its text alone, whatever wrote it: no mount, no host spelling (host-paths.ts), no IO. Pure.

/** A path with its `//` collapsed and its `.` and `..` segments resolved by their text: `/workspace/./src//x`
 *  and `/workspace/tests/../src/x` read `/workspace/src/x`, `./src/x` reads `src/x`. A `..` that climbs above the
 *  path's start is kept. */
export function normalisePath(path: string): string {
  const absolute = path.startsWith("/");
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === ".." && out.length > 0 && out[out.length - 1] !== "..") out.pop();
    else if (part === ".." && absolute) continue;
    else out.push(part);
  }
  const text = out.join("/");
  return absolute ? `/${text}` : text === "" ? "." : text;
}
