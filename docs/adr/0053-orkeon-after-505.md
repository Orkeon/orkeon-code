# ADR 0053: Orkeon main after #505, parallel read-only spawns, a wait that hands the permit back, folded rule keys

- **Status**: accepted
- **Date**: 2026-11-30
- **Builds on**: [ADR 0013](0013-pin-on-orkeon-commit.md), [ADR 0045](0045-orkeon-after-503.md),
  [ADR 0048](0048-nested-fan-out.md)

## Context

The pin moves from `ffb543d` to Orkeon `main` `ea60fe0`, one merge later, twelve commits past `1.4.0`. **#505**
answers five issues:

- **#504, read-only spawns of one response run together, and `ctx.waitForChildren()`.** The `spawn_agent` calls of one
  model response that start agents declared `readOnly()` join the parallel reads of that response, within
  `MaxParallelToolCalls` and the crew's `concurrency(n)`; any other spawn is a barrier. `ctx.waitForChildren()` waits
  until no background child of the context runs and hands the crew permit back while it waits; called while an act of
  the same context runs, it rejects. Unchanged: one instance of an agent at a time, the spawn budget per spawner
  (3 by default), and a body that polls keeps its permit.
- **#506, a session rule reads its argument under every spelling the tool binds.** The gate folds the call's keys and
  the rule's argument to snake case, without regard to case: `{"Path": …}` meets a rule on `path`. A call naming the
  argument twice meets a deny rule, never an allow rule. The access a tool declares reads the value it binds, the last
  of a doubled key.
- **#507, a cancelled background child posts nothing.** A child cancelled by the end of its act or by `crew.stop` no
  longer reaches the next act as `agent <name> failed: …`. There is still no call that drains the inbox.
- **#508, #509, `crew.send` right after `crew.stop` runs** once the stopped run lets go, and the stopped run's end no
  longer changes the state of the new one.

A probe with no model call, run on `ea60fe0`, measured:

- Two script tool calls of one response still run one after the other (the second started about 1 s after the first,
  once it ended): a script tool never joins a parallel group, whose members the runtime picks by tool name.
- Two read-only `spawn_agent` calls of distinct agents in one response overlap: both start within 5 ms and end
  together. For such a group of two or more the spawner lends its crew permit back while the group runs, and each child
  takes a permit of its own. Two fan-outs of four children each at a concurrency of 5 did not hang.
- Children cancelled by `crew.stop` or by the end of their act post nothing to the next act, and nothing deadlocked.
- `ctx.waitForChildren()` called from a tool handler while the act runs rejects at once ("cannot wait while an act of
  this context is running").

The typings of the crews (`src/crews/.orkeon/orkeon.d.ts`) were regenerated from `ea60fe0`
(`ctx.waitForChildren()`, the read-only spawns, the budget per spawner, `crew.stop` and `crew.send`); those of the
commands (`src/commands/.orkeon/orkeon-cli.d.ts`) did not change between the two pins.

## Decision

- **The fan-out keeps its slots and its polling.** `explore_parallel` and `verify_claims` wait from a tool handler,
  inside the turn's act, where `ctx.waitForChildren()` rejects: the turn holds its permit while its children run, and
  the arithmetic of ADR 0048 stands. The agent mutex still asks for slots of distinct names.
- **The guards that refuse a respelled or doubled key stay.** The gate now folds a rule's argument, so `ruledInputKey`
  no longer closes a hole of the gate's own, but it is stricter: it refuses a key spelled otherwise or twice outright,
  whatever the rule's effect and the mode, where the gate leaves a doubled key under an allow rule to the mode (a
  question in `default`); the gate covers the session's rules. It also checks the arguments our own checks read by
  name: the top-level arguments of the path lists, and a spawn's `agent` and `input` for the turn's child guards.
  Each caller keeps it; its comment says what it covers beyond the gate. The other guards that read an argument by
  name keep their own check of its spelling: the path lists (`pathListRefusal` in `hostCallbacks`, whose
  `ambiguousPathKey` also refuses a respelled `path` inside an `edit_batch` operation), the writer's single target
  (`writer-guard.ts`) and the shared memory's guard (`layout.ts`, operations included).
- **The settling of a stopped child stays ours.** `runChildFanOut` still settles the calls whose children it stopped
  as `failed` or `cancelled`, from its own state: the runtime no longer posts their failure, so the tool's result is
  the one place the turn reads it.
- **Nothing else is adopted.** The crew does not call `crew.send` after `crew.stop`.

## Consequences

- An explorer stopped at the fan-out's ceiling, on a cancel or at the end of the turn's act no longer adds an
  `agent … failed` line to the turn's next model call.
- Two `spawn_agent` calls of distinct read-only agents in one message (the explorer and the verifier) may now run
  together; two of the explorer still run one after the other.
- The tool and docker modes still run `1.4.0`, which has none of this and on which the main loop does not run
  (ADR 0045).
- The parallel spawns and the folded rule keys were measured without a model; no turn was run at a console.

## Note (2026-11-30): two spawns of the explorer in one message

A live turn sent three `spawn_agent` calls of the explorer in one message: the first ran, the second waited for it,
the third failed with `Recursive invocation of agent 'explorer' is not supported`. The runtime's re-entrance check
reads one crew-wide attribution (`JsCrew.Run.cs`, `ResolveAgent`), so a spawn of the explorer judged while another
of the same message runs is taken for a recursion; "still run one after the other" above holds only when that check
passes. The turn's callback now lets one spawn of an agent run at a time and refuses the next, naming
`explore_parallel`, until the first one returned; the runtime's check is reported to Orkeon.

## Note (2026-11-30): Orkeon #513

Orkeon #512 is fixed by #513, and the pin moves to its merge `3673423`. `spawn_agent`, `ctx.spawnBackground` and
`ctx.delegate` are judged against the caller's own chain of spawns and delegations (A → B → A is refused); another
run of the target elsewhere in the crew is waited for. A second spawn of the explorer in one message therefore runs
after the first, not beside it. The turn's callback keeps refusing it: independent briefs go to `explore_parallel`,
where they run at once, and a brief awaiting a report goes out once that report is back. Nothing else changes for
Orkeon Code: the typings change in their comments only.
