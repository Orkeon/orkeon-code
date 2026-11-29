# ADR 0046: the main loop delegates by default, and keeps only what a few reads settle

- **Status**: accepted
- **Date**: 2026-11-29
- **Builds on**: [ADR 0003](0003-prompts-from-a-behaviour-specification.md),
  [ADR 0038](0038-agents-profile.md), [ADR 0039](0039-route-effort-and-explorer.md)

## Context

The search section of the main-loop header sent a question to the explorer only past a threshold: several
repositories, or more than about ten files to read. Under it the turn read for itself, and a question sized narrow
went to the explorer only once it had grown past about ten reads or index calls. The turn runs on `llm.profile`,
the model the user pays most for, while the explorer runs on `agents.profile` when one is set, often a cheaper
model, and in its own context. With `explore_parallel` several briefs now run at once. The threshold left the
dearest model doing most of the reading of a question held in one repository, ten reads at a time, each resending
the whole context of the turn.

## Decision

- **The turn orchestrates, explorers read.** The first step of How to search now says: do yourself only what one
  call or a few reads settle (a named file, a symbol to look up, files already read); all else, one repository or
  several, goes to explorers, and the turn splits the question, checks the reports and answers.
- **The threshold of about ten is retired** from the first step, from its stop rule (past a few reads or index calls,
  brief the rest) and from the read-only session's pointer (a survey past a few reads goes to the explorers).
- **The reports are checked**: the turn reads a few of the `path:line` a conclusion rests on. The explorer's line
  still says a change re-reads the lines it rests on.
- **What stays**: one orienting call at most, every independent brief in one `explore_parallel` call, never two, a
  brief per boundary between repositories that call each other, `spawn_agent` for a lone brief or a follow-up.
- **The header does not grow.** The step was rewritten within its length (893 characters), the survey pointer is
  shorter, and the ceiling stays at 13 000.

## Consequences

- A question held in one repository that needs more than a few reads costs spawns and wall time where it cost reads
  of the turn: each spawn takes a routing pick and an act of up to 30 iterations. The budget of eight spawns a turn
  is unchanged.
- "A few" is not counted: the turn judges it, as it judged "about ten". A test checks the old threshold is gone; no
  test measures how often a live turn now delegates.
- On a session without `agents.profile` the explorer runs on the turn's own model: delegating then saves context,
  not price.
- Not done: a count of the turn's own reads that refuses past a limit, a measure on live turns.
