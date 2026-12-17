# ADR 0056: the imports between crews are an exact list

- **Status**: accepted
- **Date**: 2026-12-17
- **Amends**: [ADR 0001](0001-clean-architecture.md)

## Context

The dependency rule of ADR 0001 reads the layers, not the crews: an application file of one crew may import the
application of any other, and `shared/infrastructure/`, which may import everything inward, may import a crew. Both
happen. `dev-change` goes on as `dev-spec`; `dev-batches` runs `dev-implement` and `dev-verify` inside a batch agent
and reads their formats; `agent-run` runs the auditor's charter; two adapters of `shared/infrastructure/orkeon/`
import the use cases they serve. Nothing said which of these were meant, and nothing would have stopped the next one:
a crew could come to depend on another by the convenience of one import.

## Decision

1. **A crew is imported by its own files and by `commands/_lib/`.** Another crew, or `shared/`, reaches it only along
   an edge listed with its reason. The table of [docs/architecture.md](../architecture.md#imports-between-crews)
   gives the edges crew by crew.
2. **The list is exact, file by file.** `CREW_EDGES` in `tests/repository/architecture.fixtures.ts` holds it; the
   architecture test fails on an import along no listed edge, and on a listed edge no import takes, so the list never
   allows more than what is used.
3. **A new edge is a decision.** Before adding one: a format, a rule or a text that both crews read goes to
   `src/shared/`; an edge is for a crew that runs another's use case, or reads its rules because it launches it.
4. The layer rules hold on these edges as everywhere: a domain file reaches another crew's domain only.

## Alternatives considered

- **Moving the shared parts to `src/shared/`.** The use cases of `dev-implement` and `dev-verify` would go there
  whole, with their texts and their domain, for one second caller each: the crews would be empty folders, and
  `shared/` would hold what belongs to one act of the dev chain.
- **Moving the two adapters into their crews.** The runtime is reached from `shared/infrastructure/` alone (ADR
  0001); a second infrastructure folder per crew would widen that rule to save two files from the list.
- **A list by crew rather than by file.** Shorter, but a pair once listed lets any file in: the edges would grow
  unseen inside it.

## Consequences

- A refactoring that moves a file of an edge edits the list in the same commit.
- The tests of the mirror are not held to the list: a test of `dev-batches` may build its data with `dev-implement`.
- The command use cases import the crews they launch, as before; their own rules hold them.
