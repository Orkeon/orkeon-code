# ADR 0049: the writer and the verifier, two more kinds of spawned agent

- **Status**: accepted (the writer), amended 2026-11-30 (the target, the header's length); the verifier is decided in
  [ADR 0051](0051-verifier-kind.md)
- **Date**: 2026-11-29
- **Builds on**: [ADR 0046](0046-main-loop-delegates-by-default.md), [ADR 0047](0047-profile-per-agent-kind.md),
  [ADR 0050](0050-brief-and-report-contract.md)

## Context

The main loop hands its reading to explorers ([ADR 0046](0046-main-loop-delegates-by-default.md)), so the turn's
context holds their reports rather than the files. The writing stayed with the turn: a long document (a report, a
guide, a design note) was drafted in the turn's own context, on the turn's model, every part of it sent again at each
later call. The draft needs the material, not the conversation that gathered it, and it can run on a profile of its
own ([ADR 0047](0047-profile-per-agent-kind.md)).

## Decision — the writer

- **A second kind, `writer`.** `SPAWNED_AGENT_KINDS` names it beside the explorer, so `agents.writer.profile`,
  `/config`, `/effort` and `/route` take it as they take the explorer's.
- **One document, one target.** Its brief opens with `Target: <path>`, then the outline and the material. The act's
  callback refuses every write whose `path` is not the target, and every tool outside the charter (the reads,
  `file_write`, `edit_file`); a brief with no target, two, or one that leaves `/workspace` once resolved, is refused
  before any act (*amended 2026-11-30: see the end*). The target and the call's `path` are resolved alike (the host's spelling read as the virtual one,
  `.` and `..` resolved), and a write that spells `path` otherwise or twice is refused, since the runtime reads keys
  in any case and keeps the last. The runtime runs one writer at a time (the instances of one agent run one after
  the other), so the crew keeps no slot of its own.
- **Not read-only.** It writes, so the crew does not declare it `.readOnly()`: a spawn of it is an edit. The header
  names it, and the crew holds it, only in a mode that edits and when no deny rule matches a spawn of it
  (`writerReachable`); `plan` and `dontAsk` never see it. Its charter runs in `acceptEdits`, and the runtime runs it
  under the stricter of that and the turn's mode, so under `default` its write is still asked.
- **A summary, never the document.** Its final answer is a short summary (target, sections, size, what stays
  open); the turn reads back only the passages it checks.
- **Its system message** keeps the material's `path:line` as given and invents nothing: the explorers' citations
  ([ADR 0050](0050-brief-and-report-contract.md)) survive into the document.
- **The header pays for its line.** The writer's line is offered only where it is reachable, and the words it costs
  were taken from other lines, so every variant stays at or under `MAX_STATIC_HEADER_CHARS` (13 000; *amended
  2026-11-30*: the length of the longest variant, once the writer's line was in, and at each later change, is tracked
  beside that constant in `crews/main-loop/domain/prompt-assembly.ts`).

## Verifier

The third kind, the read-only verifier, is decided in [ADR 0051](0051-verifier-kind.md).

## Consequences

- A long document no longer fills the turn's context; the writer's profile can be a higher rung than the explorer's.
- The guard compares paths lexically: a symbolic link under the project is not followed, so a link named as the
  target writes where it points. No port tells a link apart without a read; the target is to be a regular file.
- Under `default` each write is asked, the spawn once more: the writer writes its document in one call when it fits.
- The gate's question inside a spawned writer under `default` has not been seen live yet.
- **Amended 2026-11-30**: the target is read on the brief's first non-blank line alone (`writerTargetOf`). A brief
  that does not open with `Target: <path>` is refused; a later line that opens with the field, in a quoted report, is
  material, never a second target, so a brief is not refused for naming two. The guard also refuses a target that
  runs through a `.git` folder, in any case and with a trailing dot or space ignored (`.git.`, `.git `), and a write that asks for `create_backup` other than `false`, a second
  file beside the target ([permissions](../permissions.md)).
