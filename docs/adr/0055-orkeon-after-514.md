# ADR 0055: Orkeon main after #514, #516, #518, #520 and #522 (`847cda1`), questions asked together in a form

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
  a reply without an `answers` list and a free answer equal to the default all read as no answer.
- **The runtime marks the recommendation.** Every form carries a default answer; since #517 (note on #518 below) the
  REPL marks the recommended option all the same, without preselecting it, so the options go out as the file holds
  them.
- **A form withdrawn by the run's cancellation is a quiet stop.** When the crew stops while its form is shown, the
  runtime throws `OperationCanceledException`; the adapter reads it as nobody answering without a reason, so the end
  message carries no warning for it.
- **The release modes cannot show the form.** `1.4.0`, which the tool and docker modes run, refuses
  `input_type: "form"` (`Unknown input_type 'form'`): the call throws, so every question round of `/dev-spec` and
  `/dev-change` there keeps its questions in the file and reads `BLOCKED` with the warning
  `the form could not be shown: …`, until a release carries #514.
- **Nothing else is adopted.** No command uses the form prompt of the scripted commands yet.

## Note: `5565bca` (#516)

The pin then moves to `5565bca`, the merge of #516, seventeen commits past `1.4.0`: it carries the version 1.5.0, but
`v1.5.0` is not tagged yet, so the release modes still run `1.4.0`. It fixes #515 (the "Indexing codebase" bar left
the status line only when the calling crew ended; it now leaves when `index_codebase` ends, and only the instance that
drew it clears it) and makes the form's refusal of repeated option labels trim them too (#514 already ignored case). `IndexBuildPhase.Done`,
marked breaking, does not reach Orkeon Code, which consumes no `IndexBuildProgress`. The typings did not change. The
labels a model gives are trimmed and deduplicated ignoring case (`tidyOptions`), and so are those read back from a
hand-edited Options cell (`parseOptionsCell`), which also drops an option without a label: no row can make the form
refuse its question.

## Note: `049961d` (#518)

The pin then moves to `049961d`, the merge of #518, eighteen commits past `1.4.0`. It fixes #517: from #514 to #516 a question that set a default
value lost its recommendation in the REPL, so the dev forms wrote `(recommended)` at the head of the first option's
description; the runtime now marks the recommended option whether a default is set or not (preselected only without
one), and that workaround is removed. The rest of #518 is a Sonar cleanup with no behaviour change.

## Note: `b1b92b5` (#520)

The pin then moves to `b1b92b5`, the merge of #520, nineteen commits past `1.4.0`. It fixes #519: under the observed
runner, a form whose questions got no reply came back with `was_default: false` and every question unanswered, the
reply of a person who submits the form empty. It now carries `was_default: true`, as under the auto-approver, which
the adapter already reads as nobody answering. The adapter's reading of a reply with no answer at all as nobody, added
while #519 was open, is removed: a person who leaves every tab of a form empty keeps those questions open and is asked
the next form, as a tab left empty always did. The typings did not change.

## Note: `847cda1` (#522)

The pin then moves to `847cda1`, the merge of #522, twenty commits past `1.4.0`. It fixes #521: a script `orkeon run`
starts, and a crew it runs (a declarative `.ork.ts` among them), now reaches `tools.humanInput`, as the shared runner
and the REPL do, so the dev crews launched by `orkeon-code run` ask their questions in a form instead of saying the
form could not be shown. A crew handed off through an alias of `globalThis` is now declarative too; Orkeon Code's
crews assign `globalThis.crew` directly and are not affected. The typings did not change.
