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

Each adoption is a change of its own, recorded with it below.

## Consequences

- The tool and docker modes still run `1.4.0`, which has none of the three.
