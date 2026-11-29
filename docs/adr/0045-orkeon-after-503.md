# ADR 0045: Orkeon main after #503, a read-only agent, declared dependencies, a queue for a busy command

- **Status**: accepted
- **Date**: 2026-11-28
- **Builds on**: [ADR 0013](0013-pin-on-orkeon-commit.md), [ADR 0044](0044-orkeon-after-499.md)

## Context

The pin moves from `f4778e0` to Orkeon `main` `ffb543d`, one merge later. **#503** answers three issues opened
from this project:

- **#500, a crew declares an agent read-only.** `agentBuilder().readOnly()` holds every act of the agent to `plan`,
  whatever mode it asks and whatever its spawner's, and refuses a call of its body that its tool does not declare a
  read for. A `spawn_agent` of such an agent declares a read, so the gate lets it through in `plan`; a spawn of any
  other agent stays an edit. Several spawns of one message still run one after another.
- **#501, `package_summary` says what a package declares.** `include_external` returns the external imports no
  indexed package holds; `include_declared` returns the dependencies of the manifest (a csproj's `PackageReference`,
  a `package.json`'s four groups), each with its name, its version when the manifest gives one, and the indexed
  package of that name when there is one.
- **#502, a busy async command can queue.** `defineAsyncCommand({ maxConcurrent, whenBusy: "queue", maxQueued })`
  keeps a line typed while the quota is full and launches it, in the order typed, when a running instance ends. The
  waiting line has a ticket, shows as `queued`, and `cancel` drops it.

The last release is still `1.4.0`, eleven commits behind the pin.

## Decision

- **The explorer is declared read-only, and a turn in `plan` can spawn it.** The runtime holds its acts to `plan`
  and its calls to reads, and a `spawn_agent` of it declares a read, so it passes in every mode without a question
  nor an allow rule. `explorerReachable` reads the deny rules alone. The explorer's act still asks `plan`, which
  states its charter. Its routed choice is logged but not recorded for `/route why`: a read-only run cannot write
  the session state.
- **`/analyze` asks for the declared packages in the calls it already makes.** Over a folder of several
  repositories, `include_declared` rides on the `package_summary` call of each package, so the section costs no
  call, and an ordinary checkout does not ask. The harvest lists the package ids two repositories or more declare,
  with the versions read for each, as written, those whose versions differ first and marked, a version not read
  marked apart rather than taken for a difference. An id that names an indexed package is listed when its versions
  differ or one is not read, and otherwise left out and counted: its use is read from the code, not from a manifest
  (a C# file that imports one of its namespaces with a `using` and names a type of it is a dependency between
  repositories, whatever the `PackageReference` or `ProjectReference` items say; an npm import by its name stays
  external). When no manifest
  was read, the section says nothing was compared rather than "none". The section on shared imports stays: an import
  and a package id do not match one to one.
- **`package_summary`'s `include_external` is not adopted.** The harvest reads the external imports of each
  repository with one `dependency_graph` call, where `include_external` would cost one call per package.
- **`/assistant` queues a line typed while a turn runs.** `maxConcurrent: 1`, `whenBusy: "queue"`, `maxQueued: 3`:
  the line waits, the carry-out of an approved plan included, and becomes the next turn; three waiting lines are
  enough for follow-ups and stop a runaway paste. The exclusive launch stays as a second guard, because a cancel
  frees the command's slot before the stopped turn's work has ended.

## Consequences

- In `default`, a spawn of the explorer no longer asks: a deny rule on `spawn_agent` is what refuses it.
- Several spawns of one message still run one after another: the runtime left that out on purpose.
- None of the three was run with a model or at a console when the pin moved: the two smokes pass, and the harvest
  was run without its synthesis.
- Stopping a turn with lines waiting can drop them all: the cancel frees the slot at once, each waiting line is
  launched while the stopped turn's work still runs, and the exclusive launch refuses it. The refusal says the
  stopped turn is still ending, and each line's text stays on its `Launching queued` line. The fix is the runtime's: a
  cancelled instance's slot settled only once its work has ended.
- The tool and docker modes still run `1.4.0`, which has none of the three, and on which the main loop no longer
  runs: the builder there has no `readOnly()`, so every launch of it fails (`/assistant`, `/verify`, `/summary`,
  `/transcribe --then`, `/voice`), until a runtime release carries #503. This is read from the sources of `1.4.0`,
  not run there. `1.4.0` reads `maxConcurrent` and ignores `whenBusy` and `maxQueued`. No fallback is written for
  it (ADR 0013): at the previous pin every
  builder method the main loop called existed in `1.4.0`, which ran the conversation without the tools and options
  it lacks; this pin is the first on which it does not run.
