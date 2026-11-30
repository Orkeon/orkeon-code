# ADR 0046: the main loop delegates by default, and keeps only what a handful of reads settle

- **Status**: accepted, amended 2026-11-30 by [ADR 0051](0051-verifier-kind.md): the check of the reports; amended
  again 2026-11-30: where a change starts, the follow-ups in a later `explore_parallel` call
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
  call or a handful of reads settle (a named file, a symbol, files already read); all else, one repository or
  several, goes to explorers, and the turn splits the question, checks the reports and answers.
- **The threshold of about ten is retired** from the first step, from its stop rule (past a handful of reads or index calls,
  brief the rest) and from the read-only session's pointer (a survey past a handful of reads goes to the explorers).
- **A change is searched the same way**: past a handful of reads the turn briefs the search, then reads and edits
  only the ranges the reports cite. (*Amended 2026-11-30*: a change starts at the ranges the reports cite rather than
  being confined to them, and the explorer's line has the turn re-read only what it checks or changes.)
- **The reports are checked**: the turn reads a few of the `path:line` a conclusion rests on. The explorer's line
  still says a change re-reads the lines it rests on. (*Amended 2026-11-30*: where the verifier is reachable, the
  claims go to `verify_claims` and the turn reads one confirmed `path:line` itself, a spot-check of the verifier,
  [ADR 0051](0051-verifier-kind.md); the few reads stay where it is not.)
- **What stays**: one orienting call at most, every independent brief in one `explore_parallel` call, never two, a
  brief per boundary between repositories that call each other, `spawn_agent` for a lone brief or a follow-up.
  (*Amended 2026-11-30*: one `explore_parallel` call per message, since two in one message run one after the other;
  the independent follow-ups the reports raise go, once read, in a later `explore_parallel` call, a second wave run
  together; `spawn_agent` keeps a lone brief or one that waits on a report.)
- **The header does not grow.** The step was rewritten within its length, the change clause paid for by shorter
  wording elsewhere in the step, and the ceiling stays at 13 000.

## Consequences

- A question held in one repository that needs more than a handful of reads costs spawns and wall time where it cost reads
  of the turn: each spawn takes a routing pick and an act of up to 30 iterations. The budget of eight spawns a turn
  is unchanged here (raised to twelve by [ADR 0051](0051-verifier-kind.md)).
- A change in a writing mode is no longer read whole by the turn before it edits: the explorers read it, and the turn
  reads again only the ranges their reports cite. An edit then rests on a report's `path:line`, which a wrong report
  makes wrong; the explorer's line still has the turn re-read the lines a change rests on.
- "A handful" is not counted: the turn judges it, as it judged "about ten". A test checks the old threshold is gone; no
  test measures how often a live turn now delegates.
- On a session without `agents.profile` the explorer runs on the turn's own model: delegating then saves context,
  not price.
- Not done: a measure on live turns.

## Alternatives

- **Keep the threshold of about ten files.** Set aside: under it the dearest model did the reading of every question
  held in one repository, each read resending the whole context of the turn, which is the cost this decision removes.
- **Count the turn's own reads at runtime**, refusing a read past a limit. Set aside: a refused read is a failed call
  the model works around rather than a reason to brief, the limit would still be a number to choose with no measure
  behind it, and a file the request names or a file already read would have to be exempted by rules the runtime
  cannot see.
