# Autonomous and embedded runs

Orkeon Code is a set of TypeScript crews. The REPL is one way to run them, not the only one: the crew that answers
`/assistant` also runs with nobody at the keyboard, in one shot from a shell, on a schedule, in a CI job, or started
by your own application. This page says what each path needs, what bounds it, and what it does not do yet.

## Let it run on its own

Autonomy is a permission mode, not a flag. Give the turn the rights the task needs and the loop runs to the end
without a question:

| Mode | What the agent may do |
|---|---|
| `acceptEdits` | Read, fetch over the network, edit files. The shell for its reads only |
| `bypassPermissions` | Everything in the tool catalogue, shell included |

- Choose it per request (`bypassPermissions: migrate the tests to node:test`), for the session (`/mode
  bypassPermissions`), or for every session (`"permissions.fallback": "bypassPermissions"` in the `orkeonCode` block
  of your user settings: a project's `.orkeon/config.json` sets only `default`, `plan` or `acceptEdits`,
  [Permissions](permissions.md)).
- In the REPL, `default` and `acceptEdits` ask you before a call the mode does not allow outright.
- In a run without an operator nobody answers, and the gate refuses what it would have asked about (the model reads
  `DENIED: …`), unless `Orkeon:Checkpointing:Enabled` is set (off in every example): the question is
  then kept and the run stops with exit `75` ([below](#one-shot-from-a-shell)).
- Give an unattended run a mode that never asks: `bypassPermissions`, or `plan` and `dontAsk` for read-only work
  ([Permissions](permissions.md)).

Under `orkeon run` (`orkeon-code run`) the gate has no one to ask, and decides each call by the mode alone:

| Mode | Under `orkeon run` |
|---|---|
| `default` | Reads only, a `github` read action and a plain `http_api` GET included: every other call is refused (the edits, `rag_eval`, a `spawn_agent` of any agent but the explorer or the verifier, the shell but its reads, a `github` or `http_api` write) |
| `acceptEdits` | Reads and edits (`file_write`, `edit_file`, `node_*`, `edit_batch`, `structural_rewrite`, `rag_ingest`, `rag_eval`, `spawn_agent`), a `github` read action and a plain `http_api` GET; the shell but its reads and the `github` and `http_api` writes are refused |
| `plan`, `dontAsk` | Reads only, a `spawn_agent` of the explorer or the verifier, `explore_parallel` and `verify_claims` included |
| `bypassPermissions` | Everything |

The gate judges the tool calls of an act only: a crew's own `tools.*` calls, made from its code, do not go through it.

An act given no `permissionMode` runs in `default`. An `onToolCall` hook runs before the gate, which then judges the
input it returns; an `"ask"` it returns is judged as an edit in `default` once the act's mode admits the call, so it is refused here
(Orkeon Code's own callbacks never ask).

What bounds a turn, whatever the mode:

- the crew budget of `main-loop`: 200 tool calls, 30 minutes, 700k context tokens (the context counted once), 12 spawned
  agents ([The explorer](turn.md#the-explorer)), 40 iterations of the loop at the default effort (10 to 160 with
  `/effort` or the `effort` input);
- the script timeout of the settings: `Orkeon:Cli:ScriptCommands:Limits` for the REPL, `Orkeon:Scripting:Limits` for
  the `orkeon run` of a standalone run (30 minutes each in the example);
- the host gate (`Orkeon:Security:PermissionGate:Enabled`), which checks every call against the mode behind the
  catalogue;
- the mounts: the project on `/workspace`, the scratch mounts `/output` and `/tmp`, your `orkeonCode` block on
  `/user-config` (read-only); in the REPL also the session's folders (`/sessions`, `/session-history` read-only,
  `/memory`) and, with speech on, `/audio` and `/transcripts` (read-only); nothing else;
- the shell allow-list of the settings.

Prefer docker mode for an unattended `bypassPermissions` turn: the shell then runs in the container, and the project
is the only directory of your machine it can write ([SECURITY.md](../SECURITY.md)).

## One shot from a shell

- `orkeon-code run <crew>` runs one crew outside the REPL, from a clone or an install: `<crew>` is a name of
  `src/crews` (`main-loop`, `git-commit`, `code-review`…) or the path of a `crew.ork.ts`.
- The project, the trust question, the settings file and the mounts are the REPL's: `--workspace` (else the current
  folder) or `--demo`, `--trust` for one run, `--settings` or the settings file the REPL would read, the project on
  `/workspace`, the state's `/output` and `/tmp`, and the `orkeonCode` block of your settings on `/user-config`.
- The runner is `orkeon run` (`Orkeon.Scripting.Cli`), found in this order: the command line `ORKEON_CLI` names,
  `orkeon` on PATH, the `bin/orkeon` of the runtime the launcher downloaded, the `orkeon` tool of a clone's
  `.config/dotnet-tools.json` (the .NET 10 SDK and nuget.org), then the `orkeon` image (`ghcr.io/orkeon/orkeon`),
  then the source mode (`ORKEON_SOURCE`, [Development](development.md)), then the runtime the package names,
  downloaded as for the REPL ([Getting started](getting-started.md); no package published so far names one).
  `--mode docker|tool|source` picks one.
- In docker mode the checkout is the container's `/work/agent`, read-only, and the project its `/work/project`: a
  path under one of them given to a path option of `orkeon run` (an `--llm-mock` file, with or without `--` before
  it) is named there. Such a file that lies outside both stops the run, since the container does not see it: put it under the project. A crew outside the
  checkout is refused.
- What follows `--` goes to `orkeon run` as is (`-- --validate`, `-- --llm-mock answers.jsonl`, `-- -v 2`), but for
  the value of an option of `orkeon run` that takes a path (`--llm-mock`, `--llm-record`, `--llm-replay`,
  `--llm-log-path`, `--inputs-file`, written `--llm-mock FILE` or `--llm-mock=FILE`) when it is relative and names a
  file or a folder of your current folder: the runner starts elsewhere (in the project, the clone or the container),
  so the launcher hands that path over absolute, resolved against the folder you ran `orkeon-code` from. An option
  the launcher does not know goes to `orkeon run` the same way when no `--` precedes it.
- `orkeon-code run --help` prints the usage of `run` on stdout and exits `0`.
- `orkeon-code.ps1` has no `run` yet: use the bash launcher (Git Bash or WSL on Windows).
- The crew reads its input from the JSON of `--inputs`.
- For `main-loop` it is what `/assistant` passes: the request and the mode.
- `permissionRules` (the session's rules, as `/permissions` lists them: `deny http_api`, `allow shell_command
  command=npm test*`) and `extraTools` (the tools of MCP servers and plugins, as `tools.extra` names them) are what
  the launching command resolves in the REPL.
- A standalone run has no session to take them from, so pass them only when you know what the catalogue should hold.
- No session rule exists outside the REPL: `permissionRules` only shapes the catalogue (a deny rule on a whole tool
  removes it), and an allow rule spares no question.
- `effort` (`low`, `medium`, `high`, `xhigh` or `max`) sets the level of the turn, as `/effort` would: the
  iterations of the loop (10 to 160) and the thinking level the provider receives both follow it. Without it the turn
  has 40 iterations and the provider receives the host's own thinking level (`Llm:Thinking:Effort`); a value that is
  no level is ignored.
- At `xhigh` or `max` a run can reach the crew's 200 tool calls or its 30 minutes before the iteration cap. Those two
  limits end the run with an error and no answer, where the iteration cap ends it with a notice in place of the
  answer.
- No flag of `orkeon run` sets the mode.
- It belongs to the crew's inputs (`--inputs '{"prompt":"…","permissionMode":"acceptEdits"}'`); the launcher turns
  the gate on, as for the REPL (`Orkeon__Security__PermissionGate__Enabled`, unless your environment sets it).
- `orkeon run` registers the analysis tools (`node_*`, `edit_batch`, `structural_rewrite`, `batch_anchors`,
  `structural_search`…) only while `RaggableTree:Enabled` is not `false`.
- With it `false`, an act given the `main-loop` catalogue fails with `UnknownToolError`.

```bash
export DEEPSEEK_API_KEY=...                       # the variable named by Llm:ApiKeyEnvVar
orkeon-code run main-loop --workspace ~/src/app \
  --inputs '{"prompt": "add a --json flag to the report command, with a test",
             "permissionMode": "bypassPermissions"}' > result.json
```

- The runner prints the crew's result as JSON on stdout, alone: the launcher sends its log lines to stderr
  (`Logging__Console__LogToStandardErrorThreshold=Trace`; a plain `orkeon run` writes them on stdout, before the
  JSON).
- Before the runner starts, the launcher ends alone:
  - `3` for an untrusted project with no terminal to ask in and no `--trust`, or when the runtime the package names
    must be downloaded and there is no terminal to ask in first (unless `ORKEON_CODE_RUNTIME_DOWNLOAD=1`);
  - `0` with nothing run when the trust question, or the question before that download, is answered no;
  - `1` on any error of its own: a usage error, an unknown crew, no settings file, no runner found, no esbuild, a
    Docker engine that does not answer, a failed source build or `dotnet tool restore`. That `1` looks like the
    runner's script error below: its message on stderr, starting with `orkeon-code:`, tells them apart.
- Then it ends with the runner's exit code: `0` when the script completed, `1` on a
  script error, `2` on a runtime error, `130` when cancelled, `75` when `Orkeon:Checkpointing:Enabled` is set and
  the run stopped on a question (`run.finished` says `waiting_for_input` with a `requestId`; `orkeon run --resume
  <run id> --input '<answer>'` continues it, and `/state` and `/runs` are the runtime's own mounts, never yours).
- Without checkpointing a headless `human_input` gets the default value no option holds, which the crews read as
  nobody answered.
- A call the gate refuses is not an error: the model reads the refusal as the tool's result and the run still exits
  `0`, so read the JSON to know what was done.
- A path of the project that leaves `/workspace` through a link (a dependency cache linked to another checkout) is
  refused by the file tools: mount that folder of its own.
- The session primitives exist in a standalone run too, but the conversation buffer, the state bag and the typed
  memory start empty and end with the process: one run is one turn.

Every crew runs this way; its `crew.ork.ts` says in its header which `inputs` it reads (`code-review`:
`{ files?, commit?, lenses?, passes? }`; `advisor`: none). The runtime smoke (`.github/workflows/runtime-smoke.yml`,
on a pull request that touches the pin, the launcher, a smoke or the sources, every week and on demand) checks that
every slash command loads (`scripts/smoke-runtime.sh`), runs one turn of `git-commit` under a mock model
(`scripts/smoke-crew.sh`) and passes every crew through `orkeon run --validate` (`scripts/smoke-validate.sh`); an
unattended turn of `main-loop` against a model is exercised by hand, not by CI.

## A dev crew, step after step

- `scripts/dev-run.sh` chains the steps of a dev crew without anyone at the keyboard: one fresh `orkeon run` per
  step, through `orkeon-code run`, which passes the settings, the model and the mounts (`ORKEON_CODE_SETTINGS`,
  `ORKEON_CODE_MODEL`; with `ORKEON_CODE_MODE=source` and `ORKEON_SOURCE`, the tool built from that Orkeon checkout).
- The packages ship it: from an install, run the `scripts/dev-run.sh` beside its `orkeon-code`.
- The variable `DEV_RUN_RUNNER` names another command, given the crew and `--inputs` alone: it passes its own `-s`
  and `-m`, or the crew runs on no settings and no mount.
- Each step's output goes to `.orkeon/dev/<code>/runs/<crew>-<n>.log` in the project, never whole to the terminal,
  which shows its last line.
- After each step the script reads the last line of the work code's event log:
  `.orkeon/dev/<code>/batches-state.md`, or the file `--log` names in the project.
- `/dev-batches` writes Code's own log, in the REPL, where its `completed` launches each batch.
- The crews this script runs one by one do not, so name a log they move (the work code's `<CODE>-BATCHES-STATE.md`),
  or every chain stops after its first step (nothing moved).
- The dev-batches crew would only name the next batch and log it launched, so the script refuses it (exit `64`): a
  run of a whole plan without anyone at the keyboard stays the REPL's `/dev-batches`.
- Without `DEV_RUN_RUNNER`, the project's trust is checked once, before the first step, where the terminal can
  answer.
- Each step then runs with its standard input on `/dev/null`, so nothing it asks can hold the chain.

```bash
ORKEON_CODE_WORKSPACE=~/src/app bash scripts/dev-run.sh dev-verify demo \
  --inputs '{"batch":"F2","plan":"demo"}' --log workbench/demo/DEMO-BATCHES-STATE.md --max-steps 10 --wait 60 --retries 2
```

In a folder of several repositories `dev-verify` and `dev-implement` are refused: run `/dev-batches` in the REPL.

- the project declined at the trust question: nothing runs, exit `0`; refused without a terminal: exit `2`;
- `closed` (the line `- <date> <time> closed`, a trailing blank or CR aside): the batches are closed, exit `0`;
- an event whose detail starts with `BLOCKED` or `GAPS`: a human decides, exit `3` (a GAPS `/dev-batches` relaunches by
  itself is followed by its `relaunched` line; only the third audit round still GAPS stays last);
- the same line as before the step: nothing moved, exit `4`, never a loop;
- `--max-steps` (default 10) reached: exit `5`;
- a step that exits `1` or `130` stops the chain with that code; one that exits `75` (a question kept by checkpointing)
  stops it with `3`, as BLOCKED does: a human answers it; one that exits `2` with a rate limit in its log
  (`429`, `rate limit`) is run again after `--wait` seconds, `--retries` times, then stops it with `2`.

`--inputs` is required: the crew's own inputs, which its `crew.ork.ts` names in its header. Each step is a new process
with an empty session: what a step needs (the batch, the plan) travels in its inputs or lives in the files of the work
code. A crew run this way gets none of what its command does first: the dev steps' check that the gate is on
(`/dev-batches`, `/dev-plan`, `/dev-spec`) and their rule sets are not applied, so give the run a settings file whose gate and rules you chose.

## On a schedule, in a CI job

The command above is one line of a cron table, a systemd timer or a Windows scheduled task. In a CI job, the image
path of `orkeon-code run` needs Docker and the API key in the job's environment, from a secret of the job; the
settings file is read from `ORKEON_CODE_SETTINGS` (or `--settings`), the project to work on is `--workspace`, and
`--trust` trusts it for that run, there being no terminal to ask in. Review
the diff the run leaves before anything merges it: the agent is an operator with the rights of its mode, not a
reviewer of its own work.

## From your application

Three ways, from the simplest:

1. **As a process, from any language.** Start `orkeon run <crew.ork.ts> --inputs <json>` with the `orkeon` tool or
   the `orkeon` image, with the mounts and the settings `orkeon-code run` passes, and read the JSON on
   stdout, or start `orkeon-code run` itself. Its `run_crew` is the reference for the command line; the exit code
   says whether the result is one. With
   `Orkeon:RunHistory:Enabled` (off for `orkeon run` by default) each run's events are kept under `/runs`
   (`Store` jsonl or sqlite, `RetentionDays` 30), which `orkeon runs list`, `show` and `tail` read.
2. **As a service.** The `orkeon-host` daemon of the Orkeon release archive (a systemd unit, a Windows service or a
   container) hosts crew folders and exposes each one behind a chat channel and, opt-in, as an A2A skill: a
   `POST /a2a/tasks/send` whose `skillId` is the crew's name runs it on the task's input. A hosted `.ork.ts` crew
   needs esbuild on the machine, which the full release archive carries and the container image does not. Orkeon
   Code's crews have not been exercised under the daemon yet: the input a hosted procedural crew receives is the
   daemon's contract ([Orkeon service host](https://github.com/Orkeon/orkeon/blob/main/docs/architecture/service-host.md)).
   Since `1.6.0` the daemon's run API also serves clients that follow and answer runs: `GET /crews`, a host-wide
   event stream `GET /events`, `GET /runs?status=`, `POST /runs/{id}/resume`, a resume on the answer
   (`Orkeon:Host:Api:ResumeOnAnswer`) and CORS for browser clients (Orkeon #544–#547, #551), described in
   [Orkeon's host API](https://github.com/Orkeon/orkeon/blob/main/docs/reference/host-api.md).
3. **In-process, in .NET.** Orkeon publishes its scripting layer on nuget.org as the `Orkeon.Scripting` package
   (`1.6.0`, the last release): an application registers it with `services.AddOrkeonScripting()` and runs a
   `crew.ork.ts` through `ICrewScriptRunner.RunAsync(path)`, the in-process form of `orkeon run`, without starting a
   process ([Running a crew in-process](https://github.com/Orkeon/orkeon/blob/main/docs/reference/hosting.md#running-a-crew-in-process)).
   esbuild is not in the package, as for the tool. Since `1.6.0` the `Orkeon.*` packages depend on one another at
   one exact version: upgrade them together (Orkeon #534). Orkeon Code's crews have not been run that way yet: a host
   example is on the [Roadmap](roadmap.md).

Whatever the path, the agent's reach is the same: the mounts you give it, the shell allow-list of the settings, the
permission mode of the input, and the host gate behind them.

## See also

- [Permissions](permissions.md): what each mode lets a turn touch, and what no mode changes.
- [Configuration](configuration.md#settings-orkeon-code-relies-on): the budgets and the limits of a turn.
- [SECURITY.md](../SECURITY.md): what confines the shell in each launch mode.
