/// <reference path="../.orkeon/orkeon-cli.d.ts" />
// /resume — a panel over the sessions of this project the launcher kept (/session-history), or their list on a
// console without panels; `/resume <words, number or id>` brings one back in place of this session (Orkeon #227).
// Entry point: wires the files, the session, the clock, the panel and the host's session service into
// _lib/session/resume.ts (runResume).
import { runResume } from "../_lib/session/resume.ts";
import { rawText } from "../_lib/args.ts";
import { showView } from "../_lib/view.ts";
import { orkeonChooser, orkeonClock, orkeonFiles, orkeonSessionIo } from "../../shared/infrastructure/orkeon/wiring.ts";
import { createSessionSwitch } from "../../shared/infrastructure/orkeon/session-switch.ts";

const deps = { files: orkeonFiles(), session: orkeonSessionIo(), clock: orkeonClock() };

defineCommand({
  name: "resume",
  description: "Pick a saved session of this project to continue; /resume <words, number or id> goes straight to it.",
  handler: async (args, ctx) =>
    showView(ctx, await runResume({ ...deps, switch: createSessionSwitch(ctx.services), chooser: orkeonChooser(ctx) }, rawText(args))),
});
