# ADR 0048: Nested fan-out: a deadlock guard and a tree-wide spawn count, no sub-orchestrator

- **Status**: accepted, amended 2026-11-30: `verify_claims` shares the tree-wide count
- **Date**: 2026-11-29
- **Builds on**: [ADR 0046](0046-main-loop-delegates-by-default.md), [ADR 0047](0047-profile-per-agent-kind.md),
  [ADR 0050](0050-brief-and-report-contract.md)

## Context

`explore_parallel` fans a turn's briefs out to explorers. The next step looked like a nested fan-out: a read-only
`sub-orchestrator` that splits a brief into briefs of its own, fans them out to explorers, then writes one synthesis.
A probe with no model call, run on the pinned runtime, measured what the runtime allows:

- **An agent is a mutex.** The instances of one agent name run one at a time: four children of one name took 4.1 s,
  four of distinct names 1.1 s. `agentBuilder().concurrency(n > 1)` is refused, and an instance queued on the mutex
  holds a permit of the crew while it waits. Hence the slots `explorer-1` to `explorer-4` of `explore_parallel`.
- **A waiting body holds its permit.** A body that polls (the crew's memory, `ctx.receive`, a pause) keeps its permit
  for the whole wait; only an `act` with `waitFor: "children"` gives it back. At a concurrency of C, at most C − 1
  waiting bodies make progress, and their children need the permits left: two of them at C = 2 deadlock. (Since the
  pin `ea60fe0`, [ADR 0053](0053-orkeon-after-505.md), a body that waits through `ctx.waitForChildren()` outside any
  `act` hands its permit back, and two such orchestrators at C = 2 both finish; a body that polls still holds it.)
- **The spawn budget counts per spawner.** A crew budget of 3 spawns let a tree of three agents spawn 6. A
  `delegationDepth` of 1 refuses the grandchildren.
- **A body that returns leaves its children running**, and one that swallows the error of a stop keeps running.

## Decision

- **No sub-orchestrator.** With the crew at 5 permits (4 slots and the turn) and the slots shared by the whole crew,
  a tree of k waiting sub-orchestrators leaves `min(4, 5 − 1 − k)` explorers at once: 3, 2, 1 then 0 for k = 1 to 4,
  where the flat fan-out of the turn runs 4. Each sub-orchestrator also adds two acts (its plan, its synthesis) in
  series with its fan-out, and a spawn of its own, which the runtime caps per spawner. More permits would not help: the slots bound
  the explorers, and more slots raise the flat fan-out as much. What a synthesis would save the turn, the brief's
  `expect` already asks of each report (ADR 0050). Nested fan-out runs fewer explorers, later and dearer, so it is not
  built, and `explore_parallel` stays the one tool: no `fan_out` beside it, no word added to the header.
- **The deadlock guard.** `orchestratorRoom(active, concurrency, slots)` (`shared/domain/agents/fan-out.ts`) is the
  children a fan-out may run at once: what the `active` waiting bodies, its own included, leave of the concurrency,
  never more than the slots. The main loop sizes its slots with it (`EXPLORER_SLOTS`, the turn the one waiting body),
  and `runChildFanOut` refuses every call at once when it is handed no slot, rather than wait for ever. The room is
  computed from constants: it does not see background children that hold a permit, and the main loop's own is never 0.
- **The spawns are counted for the tree.** `treeSpawnsLeft` counts the turn's spawns from the crew's instance rows,
  numbered across the whole tree, so the explorers of earlier calls and the turn's `spawn_agent` calls count against the
  8 that gates `explore_parallel`. It gates that tool only: `spawn_agent` stays capped per spawner by the runtime.
  (ADR 0051 raised the budget to 12, so a fan-out, a verification and the writer fit in one turn. *Amended
  2026-11-30*: `verify_claims`, added by ADR 0051, is gated by the same count, through `turnSpawnsLeft`; only
  `spawn_agent` stays outside it.)

## Consequences

- A kind that waits on children of its own, if one is ever added, takes its room from `orchestratorRoom` with itself
  among the active bodies, runs its briefs itself when the room is 0, stops its children on a cancel or a ceiling and
  throws again when `ctx.signal` is aborted.
- The guard costs nothing while the turn is the only waiting body: the main loop's 4 slots and 5 permits stand.
- The measures are those of the runtime pinned when this was decided. At the pin `ea60fe0` (Orkeon #504,
  [ADR 0053](0053-orkeon-after-505.md)) a body can wait for its children without its permit, through
  `ctx.waitForChildren()`, but only outside an `act`: called from a tool handler while the turn's act runs it rejects
  at once, so `explore_parallel` and `verify_claims` keep their slots and their polling, and the turn still holds its
  permit while they wait. The agent mutex and the spawn budget per spawner remain. A sub-orchestrator could now wait
  for its explorers outside an act without its permit, but the four slots still bound the explorers, so it would run
  no more than the turn's flat fan-out, after two more acts: the decision stands. A concurrency per agent would
  reopen it.
