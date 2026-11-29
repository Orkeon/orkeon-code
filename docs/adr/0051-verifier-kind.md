# ADR 0051: A read-only verifier checks the claims an answer rests on

- **Status**: accepted
- **Date**: 2026-11-29
- **Builds on**: [ADR 0047](0047-profile-per-agent-kind.md), [ADR 0048](0048-nested-fan-out.md),
  [ADR 0050](0050-brief-and-report-contract.md)

## Context

Explorer reports cite the `path:line` each finding rests on (ADR 0050), and the header told the turn to check a few
of them itself before answering. Those reads land in the turn's own context, the one that the fan-out exists to keep
small, and a turn that checks only a few still answers on the rest unchecked.

## Decision

- **A second spawned kind, `verifier`** (`crews/main-loop/domain/verifier-charter.ts`): read-only, so a spawn of it
  is a read and `plan` reaches it; reads, searches and the code index only; 20 iterations, since it reads what is
  cited rather than searching.
- **Its own tool, `verify_claims`**, not a field of `explore_parallel`: its input is claims with refs, not briefs,
  and its output is verdict lines, not reports, so each tool keeps a schema of its own and a deny rule on one leaves
  the other. The claims (at most 24, one statement each, one to four `path:line` refs, read by the pattern of the
  report's citations) are validated in the domain before any spawn.
- **The fan-out of `explore_parallel`, reused**: groups of at most 6 claims on slots `verifier-1` to `verifier-4`,
  keys the turn issues, the tree-wide spawn count, the deny rules on `spawn_agent agent=verifier` checked per group.
- **A verdict per claim, parsed tolerantly**: `<id> confirmed|refuted|unverifiable — <path:line> <evidence>`. An id
  not handed is dropped, a claim with no line, a confirmation that cites nothing and one that cites no file of the
  claim's `refs` come back `unverifiable`. The
  verifier tries to refute first, reads every cited range, and adds no claim.
- **The header pays for it**: where the verifier is reachable, the search step's "Check a few `path:line`…" gives way
  to the line that hands the claims to `verify_claims`, then has the turn read one confirmed `path:line` itself, a
  spot-check of the verifier, paid for by shorter wording of the long result's, the chat's and the index freshness lines (longest
  variant 12 998 of 13 000).
- **Its profile**: `agents.verifier.profile`, as for the explorer (ADR 0047).

## Consequences

- The turn answers on claims checked outside its context; a `refuted` or `unverifiable` claim is not stated as fact.
- Each verifier is a spawn of the turn's, shared with the explorers and the writer. At 8, a fan-out of six left one
  verifier and no writer, so the budget is raised to 12: the widest fan-out (six), a full verification (four), the
  writer and one follow-up. The fan-out's wait no longer follows the budget: it stays two waves of the four slots
  (`EXPLORE_PARALLEL_WAVES`), since three would reach the turn's whole wall time.
- The verifier and explorer slots, and the writer, share the four permits the turn leaves of the crew's 5. Tool calls of one message run one after the other, so a
  `verify_claims` call does not wait on `explore_parallel`'s explorers; were they ever run together, the verifiers
  would wait for permits inside their 400 s ceiling.
- Where the verifier cannot be reached (a deny rule), the header keeps the turn's own check of a few cited lines.
