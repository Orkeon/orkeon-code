# Development

This page is for who changes Orkeon Code: the checks a change must pass, how to run one crew alone, where the
runtime's typings come from, how the pin on Orkeon moves, and how a release is cut. The rules of the code are in
[CONTRIBUTING.md](../CONTRIBUTING.md), its layout in [Architecture](architecture.md).

## The checks

| Command | What it proves | Needs |
|---|---|---|
| `npm test` | Every `*.test.ts` under `tests/` passes (`node --test`, native type stripping), the dependency rule of `tests/repository/architecture.test.ts` included | Node 24 |
| `npm run typecheck` | The whole project type-checks (`scripts/typecheck.mjs`, `tsc` over `tsconfig.json`, one line per error) | `npm ci` |
| `npm run bundle:check` | Every command and crew bundles with the runtime's esbuild flags, without any Node API | `npm ci` |
| `npm run check:provenance` | No marker of another product's material in the sources (`scripts/provenance-markers.json`); `-- --strict` also requires the baseline to be empty, as CI does | Node |
| `npm run docs:commands -- --check` | `docs/commands.md` and `docs/fr/commands.md` match the commands | Node |
| `node scripts/check-docs-parity.mjs` | `docs/fr/` mirrors `docs/`: every page has its French twin, with the same heading levels, the same code blocks and tables of the same length, and the two `toc.yml` list the same pages | Node |
| `npm run check` | All of the above | `npm ci` |
| `bash scripts/smoke-runtime.sh [--mode ...]` | The real REPL loads every command (`N loaded, 0 skipped, 0 conflicts`) | a runtime |
| `bash scripts/smoke-crew.sh` | `git-commit` commits on a fresh copy of the demo fixture under `orkeon run --llm-mock`: one crew turn through the runtime, no key, no network | a runtime, git |
| `bash scripts/smoke-validate.sh` | Every crew passes `orkeon run --validate`: the runtime resolves the settings, builds its host and checks the script up to its bundle (the version directive, the types over its own typings, esbuild) without running it, no key, no network | a runtime |
| `bash scripts/check-file-modes.sh` | Scripts are committed executable | git |
| `node scripts/render-prompts.mjs <dir>` | Writes every prompt as the model reads it (`tests/support/fixtures/prompt-catalogue.ts`), to review a prompt change as a `diff -r` of two renders; `tests/repository/prompt-contract.test.ts` checks the same catalogue | Node 24 |

- CI (`.github/workflows/ci.yml`) runs, as separate steps on every pull request and push to `main`, the tests, the
  type check, the bundle check, the provenance gate, the two command pages up to date, the documentation parity and
  the file modes (that is `npm run check` plus the file modes).
- `runtime-smoke.yml` runs the three smokes every Monday, on demand (`workflow_dispatch`), and on a pull request
  that touches `.orkeon-version`, `orkeon-code`, a smoke script or what it runs
  (`scripts/setup-fixture.sh`, the mock answers under `tests/fixtures/llm-mock/`), `src/commands/**`, `src/crews/**`,
  `src/shared/**` or the workflow.
- The job checks Orkeon's sources out at the pin read from `.orkeon-version`, builds the REPL and the `orkeon` tool
  and runs the source mode, the reference runtime: the REPL loads every command, then `git-commit` commits on a
  fresh copy of the demo fixture under `--llm-mock` (`scripts/smoke-crew.sh`), the model's one answer read from
  `tests/fixtures/llm-mock/git-commit.jsonl` and checked against the fixture's `HEAD`, then every crew passes
  `orkeon run --validate` (`scripts/smoke-validate.sh`). The validate step first installs the TypeScript compiler
  the runtime pins, in `tools/scripting-typecheck` of the Orkeon checkout, where the runtime finds it.
- Locally, `ORKEON_SOURCE=<an Orkeon checkout at the pin> bash scripts/smoke-runtime.sh --mode source`, then
  `ORKEON_CODE_MODE=source bash scripts/smoke-crew.sh` and `ORKEON_CODE_MODE=source bash scripts/smoke-validate.sh`
  are the same checks.
- `--validate` needs a TypeScript compiler: without one the runtime skips the type check, and the smoke fails that
  crew. Install the one the runtime pins once per checkout: `npm --prefix "$ORKEON_SOURCE/tools/scripting-typecheck" ci`.
  `ORKEON_Orkeon__Scripting__Toolchain__TscPath=<absolute path to tsc>` names another.
- The runtime judges a crew of this project as a procedural script, since none assigns `globalThis.crew` in its own
  source: `--validate` bundles it and never runs it ([ADR 0025](adr/0025-orkeon-after-317.md)).

## Running a crew alone

```bash
./orkeon-code run git-commit --demo
./orkeon-code run project-init --workspace ~/src/app
./orkeon-code run src/crews/_probe-shared-memory/probe.ork.ts --workspace <scratch> --trust   # a probe, by its path
```

`orkeon-code run` ([Autonomous and embedded runs](headless.md)) finds `orkeon run` as the REPL finds its runtime; in a
clone without one on PATH it uses the `orkeon` tool (`Orkeon.Scripting.Cli`, nuget.org, named by `.config/dotnet-tools.json`; the .NET SDK
that restores and runs it is pinned by `global.json`, like Orkeon's: `10.0.300` with `rollForward: latestFeature`) or the
`orkeon` image, on the current folder unless `--workspace` or `--demo` says otherwise. Both are a release:
the tool is on nuget.org at `1.4.0`, the image is `ghcr.io/orkeon/orkeon:latest` (`1.4.0`), both nineteen commits behind the pin at this writing (the `browser` tool among them, which `1.4.0` has under its former name `firefox`, and the read-only agent of Orkeon #500: `main-loop` declares its explorer `.readOnly()`, so every launch of the main loop fails on `1.4.0` until a runtime release carries Orkeon #503: a turn of `/assistant`, `/verify`, `/summary`, `/transcribe --then` and `/voice`; and the question form of Orkeon #514: `1.4.0` refuses `input_type: "form"`, so every question round of `/dev-spec` and `/dev-change` reads `BLOCKED` with the warning `the form could not be shown: …`);
the tool carries no esbuild, the launcher takes the one `npm ci` installed;
`ORKEON_CODE_MODE=source ORKEON_SOURCE=<checkout at the pin>` runs it from an Orkeon checkout, built on the spot. That tool reads its script limits from
`Orkeon:Scripting:Limits`, not from the REPL's `Orkeon:Cli:ScriptCommands:Limits`
([Configuration](configuration.md#settings-orkeon-code-relies-on)).

The run is headless: nobody answers the permission gate's questions, and there are no session rules. With the gate
on, as the example settings set it, a call the mode would ask about is refused instead (the model reads
`DENIED: …`): `main-loop` launched without a mode runs in `default`, so its writes, commands and network reads are
refused. Give it a mode to let them run, e.g.
`--inputs '{"prompt":"…","permissionMode":"bypassPermissions"}'`, on a project you can afford to change. The same command run
unattended, from a scheduler, a CI job or an application: [Autonomous and embedded runs](headless.md).

## Typings

`src/crews/.orkeon/orkeon.d.ts` and `src/commands/.orkeon/orkeon-cli.d.ts` describe the runtime API. They are
generated by `orkeon typings` from the pin: `ORKEON_SOURCE=<path to an Orkeon checkout> npm run typings`, never
edited by hand, the same variable the launcher's source mode reads. The checkout must sit at the pin, refused
otherwise (`npm run typings -- --any` overrides it); without `ORKEON_SOURCE`, the typings come from the release of
`.config/dotnet-tools.json`, with a warning, not from the pin.

## Upgrading Orkeon

The pin is a commit of Orkeon's `main`, never a release ([ADR 0013](adr/0013-pin-on-orkeon-commit.md)). It lives in
four places that must agree (`tests/repository/version.test.ts` checks the first two):

1. `.orkeon-version`: the full commit, whose first seven characters the launcher, `/status` and `/doctor` print;
2. `src/commands/_lib/status/meta.ts`: `ORKEON_RUNTIME_COMMIT`, the same commit;
3. `package.json`: `esbuild`, pinned to the version the runtime bundles with
   (`tools/scripting-esbuild/package-lock.json` in Orkeon/orkeon at that commit);
4. `global.json`: the .NET SDK, the same pin as Orkeon's `global.json` at that commit (`tests/repository/version.test.ts`
   checks it).

`.config/dotnet-tools.json` names the last release of `orkeon.scripting.cli`, for the tool fallback of the typings and
of `orkeon-code run`: it does not follow the pin. Then:

```bash
export ORKEON_SOURCE=<an Orkeon checkout at the pin>
npm ci && npm run typings && npm run check && bash scripts/smoke-runtime.sh --mode source
```

and a live session on the demo fixture (`/init`, `/assistant`, `/commit`, `/review`) before merging. Dependabot leaves esbuild alone for that reason.

The major of `@types/node` follows the Node major the project runs on (`.nvmrc`, `engines.node` of `package.json`):
newer typings would admit APIs absent at runtime. Dependabot keeps it to minor and patch bumps; the major moves by
hand, with `.nvmrc`.

## Releasing

1. Move the `[Unreleased]` entries of `CHANGELOG.md` under `## [x.y.z] - YYYY-MM-DD`.
2. Bump `package.json` `version` and `CLI_VERSION` in `src/commands/_lib/status/meta.ts` (the test keeps them equal), and
   the release notes (`RELEASE_NOTES`) in `src/commands/_lib/status/messages.ts`.
3. Run `ORKEON_SOURCE=<an Orkeon checkout at the pin> bash scripts/check-shared-memory.sh` (the probe calls
   `rag_eval` from its code, outside the permission gate, so nothing is asked in any mode; it runs the probe through `orkeon-code run`, from the pin's sources with `ORKEON_SOURCE`, else on the
   runner `orkeon-code run` finds, in the order of [Autonomous and embedded runs](headless.md#one-shot-from-a-shell)): the shared memory's recall on
   its reference set must end on `check-shared-memory: thresholds met` (recall@5 >= 0.85, MRR >= 0.70). The question
   with no answer (q13) passes only when the runtime's settings give `Orkeon:Rag:Retrieval:MinScore`: without that
   floor every query returns passages, q13 fails and so does the check. The examples give 0.6.
4. Merge, then tag `vx.y.z` on `main` and push the tag: `release.yml` checks that the tag matches, runs the checks
   and the strict provenance gate, and publishes the GitHub Release with the runnable archives
   (`orkeon-code-<v>.tar.gz` and `.zip`, what the installers fetch), `install.sh` and `install.ps1`, the source
   archives, `SHA256SUMS` and a build provenance attestation (`gh attestation verify <file> --repo
   Orkeon/orkeon-code`). Its `npm` job then publishes the package to npm with provenance: through trusted publishing
   (configured on npmjs.com for this repository), or with the `NPM_TOKEN` secret when the repository sets one; a
   version with a suffix goes to the `next` dist-tag, any other to `latest`.

A version with a suffix (`-alpha.1`, `-rc.1`) is published as a pre-release.
