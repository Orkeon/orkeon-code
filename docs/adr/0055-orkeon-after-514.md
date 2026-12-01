# ADR 0055: Orkeon main after #514, questions asked together in a form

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
- **Nothing else is adopted.** No command uses the form prompt of the scripted commands yet.

## Note: `5565bca` (#516)

The pin then moves to `5565bca`, the merge of #516: the 1.5.0 release commit, which also fixes #515 (the
"Indexing codebase" bar left the status line only when the calling crew ended; it now leaves when `index_codebase`
ends, and only the instance that drew it clears it) and matches a form's duplicate option labels trimmed. The
typings did not change; Orkeon Code's option labels are already trimmed and deduplicated ignoring case.
