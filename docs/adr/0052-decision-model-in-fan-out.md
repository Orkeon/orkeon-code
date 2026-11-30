# ADR 0052: the decision model in the fan-out, where it is good

- **Status**: accepted
- **Date**: 2026-11-29
- **Builds on**: [ADR 0027](0027-decision-model-optimisations.md), [ADR 0034](0034-orkeon-after-470.md),
  [ADR 0039](0039-route-effort-and-explorer.md), [ADR 0047](0047-profile-per-agent-kind.md),
  [ADR 0050](0050-brief-and-report-contract.md), [ADR 0051](0051-verifier-kind.md)

## Context

The main loop now hands work to three spawned kinds: explorers (`explore_parallel`, slots `explorer-1` to
`explorer-4`), the writer, and verifiers (`verify_claims`, slots `verifier-1` to `verifier-4`). The host's decision
model answers typed questions (a choice, a score, a yes or no) with probabilities in about 200 ms, writes no text,
and fails open; it already serves `route.agents`, `compaction.prune` and `skills.suggest`. It cannot plan, so the
question was where in the fan-out a fast typed judgement pays, and where it does not.

Three places were looked at:

1. **A rung per kind.** Under `route.agents`, each spawned kind's act should be routed within its own kind's
   ceiling (`agents.<kind>.profile`).
2. **The joined reports of `explore_parallel`.** Several explorers can bring back more than a turn wants to read in
   one tool result, and nothing trims them on arrival: `compaction.prune` judges the *older* results of the read
   tools inside the loop, never the fresh result of a script tool.
3. **The spot-check of `verify_claims`.** The header tells the turn to read one confirmed `path:line` itself; with
   several confirmed, which one it reads is left to chance.

## Decision

- **1 is already done, so nothing is built.** The crew entry point builds each kind's body with
  `orkeonSpawnedActRoute(ctx, routes, kind)` for its own kind (`explorer`, `writer`, `verifier`), and
  `spawnedActProfilesOf` makes that kind's profile the ceiling of its pick, `agents.profile` failing it, never the
  turn's own when either is named. The tests only covered the explorer: cases for the writer and the verifier are
  added (`tests/shared/domain/llm-profile.test.ts`), no code changes.
- **2: the joined reports are pruned past one file_read's cut, under `compaction.prune`.** When the joined result
  passes 32 000 characters (`FILE_READ_CUT_TOKENS × CHARS_PER_TOKEN`, what one read may bring), each report of two
  sections or more is split into sections (blocks between blank lines, a heading joined to its block, a fenced
  block kept whole) and the decision model is asked, once per report and against that report's brief question,
  one yes or no per section (24 at most, the head of each): does it help answer the question. The sections with the
  lowest probability go first, the later one between equal ones, until the excess is freed. A section with no
  answer is never cut; a report keeps one section at least, so no report disappears; a kept section stays whole,
  so its citations stay; a report that lost sections ends with a mark naming how many and the citations only they
  held, so the turn can read them again. The log says how much was cut. The selection is pure
  (`crews/main-loop/domain/report-pruning.ts`), the orchestration in `crews/main-loop/application/fan-out-judge.ts`
  through the `DecisionModel` port. The switch is `compaction.prune`: the same purpose (keep the turn's context to
  what it needs), the same judge, and a person who turned one on wants the other.
- **3: the confirmed claim the answer rests on most is named first, under a new key `verify.rank`.** With it on and
  two confirmed claims or more, the decision model is asked one choice among the confirmed claims, the turn's
  request as its state. The result keeps its summary line and then names the chosen claim and the `path:line` to
  read (the first its verdict cites, else its first ref), before the verdict lines in the call's order. The header
  is unchanged: it already says "then read one confirmed `path:line` yourself", and is at 12 998 of its 13 000
  characters. A new key rather than `route.agents`, which picks profiles, or `compaction.prune`, which removes
  text: this one only orders, and is turned on on its own.
- **Each use fails open.** A setting that cannot be read, no decision model, a call that throws and an answer that
  does not read leave the result as the children gave it. `verify.rank` on without a decision model says so once
  per call; `compaction.prune` already says it once per turn.

## Consequences

- A wide fan-out no longer floods the turn with one oversized result once `compaction.prune` is on, and what was
  cut stays reachable by its citations.
- The cut is measured on the sections' characters, so the result may stay a little above 32 000 by the length of
  the marks.
- A spot-check now reads the claim that matters most rather than the first one, at one decision call per
  verification.
- The decision model's questions are short fixed texts in `crews/main-loop/domain/prompts.ts`; it reads the head of
  each section and the head of the request, never the whole turn.
