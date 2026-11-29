# ADR 0050: a brief that says what is known and what to report, a report that cites its sources

- **Status**: accepted
- **Date**: 2026-11-29
- **Builds on**: [ADR 0003](0003-prompts-from-a-behaviour-specification.md),
  [ADR 0026](0026-text-isolation.md), [ADR 0039](0039-route-effort-and-explorer.md)

## Context

An explorer sees its brief and nothing else, and the turn sees its report and nothing else: each handoff drops what
the other side held. `explore_parallel` took a brief as one free text, with its paths beside it, so two things a turn
knows were lost on the way out:

- **What is already settled.** The turn has often read part of the answer or ruled a lead out; the explorer, not told,
  spends its counted iterations establishing it again.
- **The shape wanted.** A turn that needs a table of callers, or a yes or no with the line that proves it, got the
  report shape the explorer chose.

On the way back, the explorer's prompt asked each fact to carry its `path:line`, but nothing checked it: a report
with no citation read as one with them, and the turn could not tell a lead from a finding.

## Decision

- **A structured brief.** A brief of `explore_parallel` is `{ question, paths?, excluded?, expect?, label? }`:
  `excluded` is what the turn already knows or ruled out (a text or a list), `expect` the shape of the report wanted.
  A plain text is the question; the older `{ brief, label?, paths? }` is still read, `brief` as the question, so no
  call the model learned is refused. A brief with no question is refused, as an empty one was.
- **Rendered compact.** The question alone is the brief, as before. With other fields, the explorer is handed the
  question, a blank line, then one labelled line per field (`Start from:`, `Already known or ruled out, not to
  establish again:`, `Report as:`). The line texts live in the main loop's domain `prompts.ts`, the assembly in
  `explore-parallel.ts` (ADR 0026). The size cap and the session's `spawn_agent` rules read the rendered brief, as the
  explorer sees it.
- **The explorer honours both.** Its system message says that what the brief gives as known or ruled out is not
  established again, and that a report shape the brief asks for is the one it takes.
- **Every finding cites a `path:line`.** The report rule names the citation shape and an example from
  `crews/main-loop/domain/markers.ts`; `crews/main-loop/domain/report.ts` reads the citations of a report with the
  pattern of the same file, so the prompt and the parser cannot drift apart.
- **An unsourced report is marked, never refused.** `joinReports` puts `ok, unsourced: no path:line cited` in the
  header of a report with no citation. A report may rightly cite nothing (a file that does not exist), and a refusal
  would throw away what the explorer found; the mark tells the turn to read it as a lead.

## Consequences

- The turn can hand over what it holds in a field the explorer reads as such, rather than burying it in the question.
- The citation check is a pattern, not a proof: it sees that a `path:line` is written, not that the line says what the
  report claims. The turn still reads again the line a change rests on.
- The tool's description sits in its schema, not in the main loop's header: the header's size is unchanged.
- `spawn_agent` briefs are left as they are: one free text, which the explorer reads with the same rules.
