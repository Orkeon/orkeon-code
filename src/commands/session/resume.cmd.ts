/// <reference path="../.orkeon/orkeon-cli.d.ts" />
// /resume — a panel over the saved sessions of this project, or their list on a console without panels and with `/resume
// show`; `/resume <words, number or id>` brings one back in place of this session (Orkeon #227).
// Entry point: wires the saved sessions, the session, the clock, the panel and the host's session and commands services
// into _lib/session/resume.ts (runResume).
import { runResume } from "../_lib/session/resume.ts";
import { rawText } from "../_lib/args.ts";
import { showView } from "../_lib/view.ts";
import { orkeonChooser, orkeonClock, orkeonSessionHistory, orkeonSessionIo } from "../../shared/infrastructure/orkeon/wiring.ts";
import { createSessionActivity } from "../../shared/infrastructure/orkeon/session-activity.ts";
import { createSessionSwitch } from "../../shared/infrastructure/orkeon/session-switch.ts";

const deps = { history: orkeonSessionHistory(), session: orkeonSessionIo(), clock: orkeonClock() };

defineCommand({
  name: "resume",
  description: "Pick a saved session of this project to continue; /resume <words, number or id> goes straight to it, /resume show lists them.",
  handler: async (args, ctx) =>
    showView(ctx, await runResume({
      ...deps, activity: createSessionActivity(ctx.services), switch: createSessionSwitch(ctx.services), chooser: orkeonChooser(ctx),
    }, rawText(args))),
});
