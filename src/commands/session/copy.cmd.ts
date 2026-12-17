/// <reference path="../.orkeon/orkeon-cli.d.ts" />
// /copy (E-1) — surface the last assistant output for copying (baseline 04
// §/copy). DEVIATION (recorded in RESULTS.md): no OS clipboard in the headless
// REPL; the full untruncated text is re-printed (the scrollback shows windowed
// excerpts) so the terminal's own copy takes over.
//
// B-11 acceptance 3: it ALSO writes /output/copy.txt. Re-printing only helps at a
// terminal a human is looking at — over a pipe, in CI, or through a log scrape the
// payload is unreachable, which is precisely when one wants it. /output is a
// mounted volume, so the file is retrievable from outside the container.
import { orkeonFiles, orkeonSessionIo } from "../../shared/infrastructure/orkeon/wiring.ts";
import { runCopy } from "../_lib/session/copy.ts";
import { showView } from "../_lib/view.ts";

const session = orkeonSessionIo();
const files = orkeonFiles();

defineCommand({
  name: "copy",
  description: "Re-print the last assistant output in full (terminal copy; no OS clipboard).",
  handler: async (_args, ctx) =>
    showView(ctx, await runCopy({ session, files, log: ctx.log, write: (line) => ctx.writeLine(line) })),
});
