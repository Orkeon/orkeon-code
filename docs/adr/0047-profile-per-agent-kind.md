# ADR 0047: `agents.<kind>.profile`, a profile per kind of spawned agent

- **Status**: accepted
- **Date**: 2026-11-29
- **Builds on**: [ADR 0038](0038-agents-profile.md), [ADR 0039](0039-route-effort-and-explorer.md)

## Context

`agents.profile` moves every agent but the main turn's onto one profile: the crews the commands launch and the
explorer the main turn spawns. The main turn will spawn more than one kind of agent: beside the read-only explorer, a
writer, a verifier or a sub-orchestrator. Their needs differ: a writer is worth the dearest rung of the subscription,
an explorer that reads and reports is not. With one key for all, either the explorers pay the writer's rung, or the
writer is held at the explorer's. The charter of a sub-agent declared a `model` field for this, which nothing ever
set: the runtime builds an agent on a profile (`llm.profile(name)`), not on a model name.

## Decision

- **A key per kind, `agents.<kind>.profile`.** The kinds are a list of the domain (`SPAWNED_AGENT_KINDS`), the
  explorer alone when this was written: `agents.explorer.profile` (the writer and the verifier joined them,
  [ADR 0049](0049-writer-and-verifier-kinds.md) and [ADR 0051](0051-verifier-kind.md)). A new kind is one more name there, and its key is declared,
  validated and listed by `/config` with the others. The names `llm.profile` takes are the ones it takes.
- **The fallback chain.** A spawned agent of a kind runs on its kind's profile, else `agents.profile`, else the turn's
  `llm.profile`, else the host's default model (`agentProfileOf`, which `spawnedAgentInput` applies).
- **The plumbing.** `/assistant` reads the keys of every kind before the launch and hands those that name a profile
  to the main loop as `agentKindProfiles`, a map by kind, beside `agentsLlmProfile`. A value that is no profile name
  is warned about at the launch and the kind follows `agents.profile`. The crews the commands launch never read it.
- **The wiring takes the kind.** `orkeonSpawnedAgent(kind)` builds the agent on its profile and
  `orkeonSpawnedActRoute(ctx, run, kind)` routes its acts between the same profiles, so the kind's profile is its
  ceiling under `route.agents`: a `crews` rule of `route-rules.json` naming a higher rung is held at it, as it is held
  at the session's for a crew.
- **The charter's `model` goes.** A field nothing reads is a promise the code does not keep; the kind's profile is
  the one way to choose what a spawned agent runs on.

## Consequences

- With the `agent-cli` example, `agents.profile subscription` and `agents.explorer.profile subscription-haiku`: the
  crews on the dearest rung, the explorers on the cheapest, each routed below its own ceiling.
- The explorers of one `explore_parallel` run four at once, the `MaxProcesses` default of `Llm:AgentCli`: a kind on
  the CLI keeps the limit at 4 or above, or one explorer's idle process is closed for another's.
- A writer, a verifier or a sub-orchestrator added later takes its kind's name at its call site and gets its key
  declared, validated and listed by `/config`, warned about by `/effort` and `/route`, with one more name in
  `SPAWNED_AGENT_KINDS`. It also needs its row in `docs/configuration.md` (and `docs/fr/`), the text of
  `docs/turn.md` (and `docs/fr/`) that names its profile, and the call site that passes its kind to the wiring.
