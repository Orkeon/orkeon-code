# ADR 0055: Orkeon main after #514 and #516 (`5565bca`), questions asked together in a form

- **Status**: accepted
- **Date**: 2026-12-01
- **Builds on**: [ADR 0013](0013-pin-on-orkeon-commit.md), [ADR 0053](0053-orkeon-after-505.md)

## Context

The pin moves from `3673423` to Orkeon `main` `d42e257`, one merge later. **#514** gives `human_input` an
`input_type: "form"`: questions asked together, one tab each, with a label, a prompt, a detail, options described in
one line, a recommended option and a free answer. The reply holds one entry per question (`answered`, `values`,
`other`), `cancelled` when the person leaves the form and `was_default` when an unattended provider answered with the
default. The scripted commands gain the same form as a `prompt` spec (`type: "form"`).

The typings of the crews (`src/crews/.orkeon/orkeon.d.ts`) were edited by hand to that form while #514 was open; the
regenerated file differs from the hand edit only by the tool's description. Those of the commands
(`src/commands/.orkeon/orkeon-cli.d.ts`) gain the form prompt.

## Decision

- **/dev-spec and /dev-change ask through the form.** Their open questions go out at most four tabs at a time,
  Blocking first; the adapter (`orkeon/human-input.ts`) reads a reply under either spelling of its keys, and a form
  the runtime cannot show is a warning beside BLOCKED, never a silent "nobody answered".
- **The default answer still means nobody.** Every form carries `NO_ANSWER` as its default: `was_default`, `cancelled`,
  a reply without answers and a free answer equal to the default all read as no answer.
- **The recommendation is written in the option.** Since #514 the REPL marks and preselects the recommended option
  only when the question carries no default, and every form carries one; so the first option's description opens
  with `(recommended)` (`formQuestions`, `dev/questions.ts`). A decision records the option from the question as the
  file holds it, without the mark.
- **A form withdrawn by the run's cancellation is a quiet stop.** When the crew stops while its form is shown, the
  runtime throws `OperationCanceledException`; the adapter reads it as nobody answering without a reason, so the end
  message carries no warning for it.
- **Nothing else is adopted.** No command uses the form prompt of the scripted commands yet.

## Note: `5565bca` (#516)

The pin then moves to `5565bca`, the merge of #516, seventeen commits past `1.4.0`: it carries the version 1.5.0, but
`v1.5.0` is not tagged yet, so the release modes still run `1.4.0`. It fixes #515 (the "Indexing codebase" bar left
the status line only when the calling crew ended; it now leaves when `index_codebase` ends, and only the instance that
drew it clears it) and refuses a form whose option labels repeat, trimmed and ignoring case. `IndexBuildPhase.Done`,
marked breaking, does not reach Orkeon Code, which consumes no `IndexBuildProgress`. The typings did not change. The
labels a model gives are trimmed and deduplicated ignoring case (`tidyOptions`), and so are those read back from a
hand-edited Options cell (`parseOptionsCell`), which also drops an option without a label: no row can make the form
refuse its question.
