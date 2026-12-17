# Decisions

The architecture decision records of Orkeon Code, in English only. An accepted record is not rewritten: a later
decision amends or replaces it in a record of its own.

## Design decisions

How the code is laid out, how the prompts are written, how the dev steps and the decision model are used.

| ADR | Decision |
|---|---|
| [0001](0001-clean-architecture.md) | Ports, adapters and entry points |
| [0003](0003-prompts-from-a-behaviour-specification.md) | Prompts from a behaviour specification |
| [0011](0011-dev-gates-and-surface.md) | the gates of an unattended run, and five dev commands instead of eight |
| [0013](0013-pin-on-orkeon-commit.md) | the pin is a commit of Orkeon's main, never a release |
| [0022](0022-host-path-spellings.md) | One canonical spelling for the host's paths, and the path lists |
| [0026](0026-text-isolation.md) | Text apart from logic, by kind and by layer |
| [0027](0027-decision-model-optimisations.md) | The decision model asked by Orkeon Code: prune, route, suggest |
| [0028](0028-runtime-downloaded-at-first-start.md) | The runtime of the pin, downloaded at the first start |
| [0032](0032-pruning-in-the-dev-acts.md) | The acts of the dev crews carry the pruning of their tool loop |

## Moves of the pin

Orkeon Code runs on one commit of Orkeon's `main`, named by `.orkeon-version`
([ADR 0013](0013-pin-on-orkeon-commit.md)). Each of these records moves that pin and says what the new runtime
changes for Orkeon Code: what is adopted, what is set aside, what is removed.

| ADR | What the move brings |
|---|---|
| [0002](0002-orkeon-rc6.md) | Orkeon 1.0.0-rc.6 only |
| [0004](0004-orkeon-after-180.md) | Orkeon main after #180, on the rc.6 pin |
| [0005](0005-orkeon-after-206.md) | Orkeon main after #206, on the rc.6 pin |
| [0006](0006-orkeon-after-213.md) | Orkeon main after #213, on the rc.6 pin |
| [0007](0007-orkeon-after-217.md) | Orkeon main after #217, on the rc.6 pin |
| [0008](0008-orkeon-after-223.md) | Orkeon main after #223, on the rc.6 pin |
| [0009](0009-orkeon-after-230.md) | Orkeon main after #230, on the rc.6 pin |
| [0010](0010-orkeon-after-234.md) | Orkeon main after #234, on the rc.6 pin, now a release |
| [0012](0012-orkeon-after-239.md) | Orkeon main after #239, the exclusive crew launch |
| [0014](0014-orkeon-after-244.md) | Orkeon main after #244, effort levels, a parallel index and an index cache |
| [0015](0015-orkeon-after-276.md) | Orkeon main after #276, the context apart from the request |
| [0016](0016-orkeon-after-280.md) | Orkeon main after #280, the edge list, bounded analysis results and a persisted memory |
| [0017](0017-orkeon-after-290.md) | Orkeon main after #290, a styled split-pane console |
| [0018](0018-orkeon-after-291.md) | Orkeon main after #291, the main loop on the main screen |
| [0019](0019-orkeon-after-293.md) | Orkeon main after #293, the `firefox` tool |
| [0020](0020-orkeon-after-295.md) | Orkeon main after #295, the rc shims removed |
| [0021](0021-orkeon-after-298.md) | Orkeon main after #298, the `firefox` browser that outlives the run |
| [0023](0023-orkeon-after-306.md) | Orkeon main after #306, `onToolCall` before the gate and the FWK lots |
| [0024](0024-orkeon-after-299.md) | What Orkeon #299 adds, adopted or set aside |
| [0025](0025-orkeon-after-317.md) | Orkeon main after #317, `orkeon run --validate` on every crew |
| [0029](0029-orkeon-after-333.md) | Orkeon main after #333 and the 1.0.0 release, a sub-agent's act routed to a profile |
| [0030](0030-orkeon-after-356.md) | Orkeon main after #356, the findings of the release validation fixed in the runtime |
| [0031](0031-orkeon-after-361.md) | Orkeon main after #361, `/effort` reads what the model takes |
| [0033](0033-orkeon-after-447.md) | Orkeon main after #447, budgets the runtime now refuses, and what stays this project's own |
| [0034](0034-orkeon-after-470.md) | Orkeon main after #470, the runtime's prune and pick, the agent-cli provider |
| [0035](0035-orkeon-after-483.md) | Orkeon main after #483, the `browser` tool in place of `firefox`, the chat family at hand |
| [0036](0036-chat-tools.md) | The chat tools, offered to the main loop where an account is declared |
| [0037](0037-orkeon-after-486.md) | Orkeon main after #486, nothing adopted, `chat_attach` left to the hosted conversations |
| [0038](0038-agents-profile.md) | `agents.profile`: the agents on another profile than the main turn |
| [0039](0039-route-effort-and-explorer.md) | The routing picks the thinking level too (`route.effort`), and reaches the explorer |
| [0040](0040-route-reach.md) | A ladder of three rungs (measured), a `/route` that says when the decision model gives no answer, the subscription ladder |
| [0041](0041-orkeon-after-488.md) | Orkeon main after #488: the thinking level reaches the subscription |
| [0042](0042-route-review.md) | The routing after an adversarial review: a level refused, a ladder misread, a test pick, fallbacks by rung |
| [0043](0043-orkeon-after-496.md) | Orkeon main after #496: the conversation of a tool loop cached, the context budget counted once, the shell's reads in `plan` |
| [0044](0044-orkeon-after-499.md) | Orkeon main after #499: a shell read stays inside the mounts, a pruned conversation no longer fails Anthropic's thinking check |
| [0045](0045-orkeon-after-503.md) | Orkeon main after #503: a read-only agent a `plan` turn can spawn, the dependencies a manifest declares, a queue for a busy command |
| [0046](0046-main-loop-delegates-by-default.md) | The main loop delegates by default: it keeps what a handful of reads settle, the explorers read the rest |
| [0047](0047-profile-per-agent-kind.md) | `agents.<kind>.profile`: a profile per kind of spawned agent, its ceiling under `route.agents` |
| [0048](0048-nested-fan-out.md) | Nested fan-out: a deadlock guard and a spawn count for the tree, no sub-orchestrator (measured) |
| [0049](0049-writer-and-verifier-kinds.md) | The writer, a second kind of spawned agent that writes one document; the verifier in 0051 |
| [0050](0050-brief-and-report-contract.md) | A brief that says what is known and what to report, a report that cites its `path:line` or is marked unsourced |
| [0051](0051-verifier-kind.md) | A read-only verifier checks the claims an answer rests on, in place of the turn re-reading their lines |
| [0052](0052-decision-model-in-fan-out.md) | The decision model in the fan-out: joined reports pruned by section under `compaction.prune`, the confirmed claim to read first under `verify.rank`; the rung per kind was already right |
| [0053](0053-orkeon-after-505.md) | Orkeon main after #505: read-only spawns of one message run together, a wait that hands the permit back, rule keys folded, cancelled children silent |
| [0054](0054-repositories-under-the-workspace.md) | The dev chain on a folder whose subfolders are repositories: one repository per batch, worktrees and pushes by repository |
| [0055](0055-orkeon-after-514.md) | Orkeon main after #514, #516, #518, #520 and #522 (`847cda1`): the dev questions asked together in a tabbed form |
| [0056](0056-imports-between-crews.md) | The imports between crews, and from the adapters to a crew, are an exact list with their reasons |
