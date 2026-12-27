# Configuration

Orkeon Code has no configuration format of its own: the settings file is an Orkeon runtime settings file, read by
the REPL through `--settings`. Start from [`config/appsettings.example.json`](../config/appsettings.example.json).

## Where the settings come from

1. `--settings FILE` on the launcher;
2. `ORKEON_CODE_SETTINGS`;
3. `config/appsettings.local.json` in the checkout (ignored by git), in a clone only: an install never reads it;
4. `~/.orkeon-code/appsettings.json` (`%USERPROFILE%\.orkeon-code\appsettings.json` on Windows; `ORKEON_CODE_HOME`
   moves the folder);
5. `~/.config/orkeon-code/appsettings.json` (`%APPDATA%\orkeon-code\appsettings.json` on Windows), the old place:
   still read, with a warning naming the new one;
6. Orkeon's own `~/.config/Orkeon/appsettings.json` (`%APPDATA%\Orkeon\appsettings.json` on Windows), the file
   `orkeon init` writes. The launcher then passes no `--settings`: the REPL reads it itself (docker mode mounts it,
   the container having no home of yours). An absolute `XDG_CONFIG_HOME` replaces `~/.config` in 5 and 6.

With none of them and a terminal, `orkeon-code setup` runs: it asks the provider (the DeepSeek example or the Ollama
one), the model, and the **name** of the environment variable that holds the key, never the key; it writes
`~/.orkeon-code/appsettings.json`, readable by you alone, and says which variable to export. `orkeon-code setup`
runs it at any time, and asks before replacing an existing file. Without a terminal the launcher stops and names
these choices.

The `orkeonCode` block of that file holds your own session settings, which a project's `.orkeon/config.json` cannot
widen ([what a project file may set](permissions.md#what-a-project-file-may-set)). The launcher copies the block alone,
never the `Llm` section, to `<state>/user-config/config.json` at each start and hands it to the session read-only, on
`/user-config`, in every mode.

Environment variables prefixed `ORKEON_` override the file (`__` separates sections): `ORKEON_Llm__Model`,
`ORKEON_Llm__ApiKey`. `ORKEON_CODE_MODEL` is a launcher shortcut for `ORKEON_Llm__Model`.

## The LLM

| Key | Meaning |
|---|---|
| `Llm:Model` | Model id sent to the endpoint |
| `Llm:BaseUrl` | OpenAI-compatible endpoint (`https://api.deepseek.com`, `https://api.openai.com/v1`, a local server...) |
| `Llm:ApiKeyEnvVar` | Name of the environment variable that holds the key. The key itself never goes in the file |
| `Llm:AvailableModels` | Models `/model` offers to switch to without relaunching |
| `Llm:Temperature`, `Llm:MaxTokens`, `Llm:TimeoutSeconds` | Generation settings |
| `Llm:MaxRateLimitWait` | Longest rate-limit window a call waits out before it fails, `00:05:00` by default |
| `Llm:Profiles:<name>:MaxRateLimitWait` | The same bound for one named profile of the host, `00:05:00` by default |
| `Llm:Profiles:<name>:Fallback`, `Llm:Profiles:<name>:FallbackBudgetSeconds` | The profiles a call of `<name>` moves to, in order, when it fails in a way a retry cannot cure: a transport error, a 5xx, a 429 once the retries are spent, a timeout |
| `Llm:ModelCapabilities:<model id>` | What a model takes: `Thinking` (`None`, `EffortOnly` for a model that always reasons, `Toggle`, `Budget`), `ReasoningEfforts`, the efforts it accepts (an `effort` a listed model does not take is sent as the highest level below it that both the model and the provider's field take, or the lowest of them when none is below, with a warning; a model listed nowhere gets every effort the provider's field takes, with a warning), `Vision`, `AudioInput`, `AudioOutput`. `Llm:ModelCapabilities:<provider>/<model id>` sets them for one provider alone |
| `Llm:Thinking:Enabled`, `Llm:Thinking:Effort` | Reasoning mode and how hard the model reasons, for the providers that have one |

What the table leaves out:

- **`Llm:MaxTokens` on a model that always reasons** (GLM-5.3 on Z.AI):
  - Its reasoning counts against `MaxTokens`. A step that answers in one long JSON, such as the plan of
    `/dev-plan`, needs room: at 24576 the reply came back cut or empty, at 65536 it fits. When the budget runs out,
    the refusal says so with the tokens spent: `the output budget (MaxTokens = …) ran out, reasoning included` for an
    empty reply, `cut short: the output budget ran out` for a reply cut in the middle.
  - GLM-5.3 takes the efforts `low`, `high` and `max` only. The runtime sends a `medium` as `low`, with a warning
    (Z.AI refuses `medium` there, HTTP 400 code 1210). Leave `Llm:Thinking:Effort` out, or ask for `high`: at `low`,
    the model hardly reasons, and the plans it writes are refused more often.
- **`Llm:MaxRateLimitWait`**:
  - A 429, or a 529 with a reset header, waits until the window the provider announces (`retry-after-ms` in
    milliseconds as OpenAI and TypeSafe send it, else `Retry-After`, compared with the provider's reset headers; the
    longest wins) resets instead of failing the turn.
  - A window longer than this fails the call at once with `LlmRateLimitException`, the wait in its message.
  - `00:00:00` waits for nothing.
- **`Llm:Profiles:<name>:Fallback`, `Llm:Profiles:<name>:FallbackBudgetSeconds`**:
  - A 4xx or a blocked content is answered as it is, a stream moves only before its first token, and each move is an
    `llm.fallback` event in the host's log.
  - `default` names the host's own profile.
  - A chain never comes back to a profile it started from.
  - `FallbackBudgetSeconds` bounds the whole chain, checked between two profiles, never cutting a call in flight.
  - Omitted, each profile's own `TimeoutSeconds` and retries bound it.
  - The Jev, Kev and Liquid examples let `small` fall back on `large`.
  - Not the `Fallback` of a route stage (`Orkeon:Decision:Profiles:<name>:Stages`), which is the profile a route
    picks when no choice reaches its threshold.
- **`Llm:ModelCapabilities:<model id>`**:
  - Unset, the runtime's own table applies.

Orkeon recognises the native providers from the endpoint and the model (OpenAI, Anthropic, Gemini, Mistral, DeepSeek,
Z.AI, Moonshot, local servers...): the list and their options are in the
[Orkeon LLM providers documentation](https://github.com/Orkeon/orkeon/blob/main/docs/architecture/llm-providers.md).
An option a provider cannot honour produces a warning, never a silent drop.

### Prompt cache

- A provider that caches the prompt (DeepSeek and OpenAI by themselves, Anthropic with `cache_control`) reports the
  tokens read from its cache and written to it.
- Orkeon keeps them per model and `/usage` and `/context` show their sum in `cacheRead` and `cacheWrite` (`n/a`
  while no call reported the count, never `0`, which reads as measured: the runtime leaves an unreported count out).
- The cache's lifetime is a per-call option of Orkeon, `orkeon:cache_ttl` (`5m` or `1h`, from an agent's cache
  setting): Anthropic honours it, the OpenAI-compatible providers and Ollama log that they cannot.
- Orkeon Code sets none, so each provider keeps its own default lifetime (a 1-hour write would cost twice the prompt
  rate).
- Anthropic caches only what a request marks: every agent of Orkeon Code marks its system prompt and its tool
  definitions (`.cache({ systemPrompt: true, tools: true })`), a prefix its prompts keep identical turn after turn,
  so from a session's second call `cacheRead` counts what Anthropic served from its cache. With either marked, the
  runtime marks the conversation too: in a tool loop each call reads what the previous one wrote and writes the
  new turns alone, and a single call, which nothing would read back, writes no conversation. An agent whose profile,
  or the host's default model, runs on `agent-cli` marks nothing (the CLI caches by its own rules).
- The agent's request wins over a host default `Llm:Cache`.

### What `/usage` counts

 `usedTokens` and `estTokens` are the conversation's size in the context window, estimated by the host. The `llm*`
columns are counted by the providers over every call: `llmInTokens` sent, `llmOutTokens` received
(`llmReasoningTokens` a part of them), `llmTokens` their sum. `cacheRead` and `cacheWrite` are parts of
`llmInTokens`, and `cacheRatio` is `cacheRead / llmInTokens`: all of them come from the host's usage account when it
keeps one, else from `session_stats`, never one from each: a cache count the account did not measure reads `n/a`,
even when `session_stats` has one. `/context` takes its `cacheRead` and `cacheWrite` by the same rule. A figure the
host does not report reads `n/a`, and so does a ratio over an unreported cache read: a measured `0` reads `0`.

A model on this machine: [`config/appsettings.ollama.example.json`](../config/appsettings.ollama.example.json) is
the example on [Ollama](https://ollama.com) serving `qwen3.5:2b` (`ollama pull qwen3.5:2b` first), no key and
nothing leaving the machine; Orkeon recognises Ollama by its port, 11434. Ollama serves every model with a window
of 4,096 tokens unless its environment says otherwise, and Orkeon does not widen it per request: the system prompt
of a turn is about 2,250 tokens before the tool schemas and the conversation, so set `OLLAMA_CONTEXT_LENGTH=16384`
on the Ollama service, or the model silently loses its instructions and its tools.

### A decision model in front of the LLM

- Orkeon can put a decision model, Jev (TypeSafe's System One, `jev-latest`), in front of a model.
- The host serves one decision provider among three, TypeSafe (`Orkeon:TypeSafe`,
  `TYPESAFE_API_KEY`), Liquid (`Orkeon:Liquid`, `LIQUID_API_KEY`) and Kev (`Orkeon:Kev`, a local server, never
  deduced): `Orkeon:Decision:Provider` names it, otherwise the host deduces it from the one section present, or from
  the one key set when no section is.
- Two sections, or two keys and no section, refuse the start, and the input guard's section is
  `Orkeon:Guardian:Llm`, fail-closed by default (`Orkeon:Decision:Guard` and `Orkeon:TypeSafe:Guard`
  are refused at start as unknown keys).
- A decision profile works the same whatever the provider: a *decision profile* (`Orkeon:Decision:Profiles:<name>`)
  wraps a named LLM profile (`Llm:Profiles:<name>`) with stages that route the request to the profile that fits it,
  guard it (prompt injection, the risks you name) or verify the answer and escalate to a stronger profile when it
  does not hold.
- `Orkeon:Guardian:Llm:Phases` may add `Output`: it judges the output of a crew *task*, holding its streamed deltas
  until they are judged, so a guarded task's answer shows at once at its end.
- `ctx.llm.act`, which every agent of Orkeon Code runs on, is not judged on output.
  [`config/appsettings.jev.example.json`](../config/appsettings.jev.example.json) is the example: the
  `Orkeon:TypeSafe` section (the key in `TYPESAFE_API_KEY`, never in the file), two LLM profiles, `small` and
  `large`, and the decision profile `guarded` over them.
- The session key `llm.profile` names the profile the agents of the commands run on, `/config set llm.profile
  guarded`: every crew a command launches builds its agents on it, the child agents of the dev steps included, unless
  `agents.profile` (below) names another profile, which leaves `llm.profile` to the main turn alone; the launch log
  and `/config list` show it.
- Without the key nothing changes: the agents run on the host's default model, as before.
- The session key `agents.profile` names the profile of every agent but the main turn's, `/config set agents.profile
  subscription`: the crews the commands launch (the dev steps and their child agents, `/review`, `/commit`,
  `/advisor`, `/compact` and the others) and the agents the main turn spawns (the explorer, the writer and the
  verifier, each kind unless its `agents.<kind>.profile` pins it). The turns of `/assistant` stay on
  `llm.profile`, else on the host's default model: the conversation runs on one model, the agents on another.
  Without the key the agents follow `llm.profile`. The launch log of a turn shows it as `agentsLlmProfile`.
- The session key `agents.<kind>.profile` names the profile of one kind of agent the main turn spawns, over
  `agents.profile`: `agents.explorer.profile` for the explorer, `agents.writer.profile` for the writer,
  `agents.verifier.profile` for the verifier, `/config set agents.explorer.profile haiku`. A spawned agent runs on its kind's profile, else `agents.profile`, else
  `llm.profile`, else the host's default model. The crews the commands launch never read it. The launch log of a
  turn shows it as `agentKindProfiles`. With `route.agents` on, the kind's profile is the ceiling of its pick: a
  `crews` rule of `route-rules.json` naming a higher rung is held at it.
- `/model show` lists, under its override line, `agents.profile` when it names one
  (`agents          : the profile 'subscription' (agents.profile)`), then a line per kind whose
  `agents.<kind>.profile` is set (`explorer agents: the profile 'haiku' (agents.explorer.profile)`). With neither set,
  the agents follow the turns and no line is added.
- A name the host does not declare fails the crew's load, its error listing the profiles the host knows.
- A plain LLM profile works the same way, with no decision model in front.
- The per-call model of `/advisor` (`advisor.model`) still applies on top of the profile.
- The `/model` override does not: under a profile the assistant's turns do not send it (it would replace the
  profile's model, and on a decision profile the model of its escalation target too), and each turn logs `/model
  override '<name>' ignored: llm.profile <profile> is active`.
- `/model show` names the profile and the first model it targets, starred among the declared models: a decision
  or a fallback profile's is that of the first profile it targets, the one it escalates or falls back to is not
  shown (the runtime does not tell it).
  `/model <name>` stores the override with a warning, to apply again once `llm.profile` is unset.
- Kev on this machine and Liquid, step by step, with their examples
  [`config/appsettings.kev.example.json`](../config/appsettings.kev.example.json) and
  [`config/appsettings.liquid.example.json`](../config/appsettings.liquid.example.json): [Decision models
  locally](decision-models-local.md).
- The stages and their settings are in [Orkeon's decision
  models](https://github.com/Orkeon/orkeon/blob/main/docs/architecture/decision-models.md).

Claude through a Max plan: [`config/appsettings.anthropic.example.json`](../config/appsettings.anthropic.example.json)
targets `https://api.anthropic.com` with `claude-opus-5-5` and the key in `ANTHROPIC_API_KEY`. Since October 2026 a Max
plan includes monthly API credits (100 USD on Max 5x, 200 USD on Max 20x, no rollover), spent through an API key of the
Anthropic Console organisation linked to the plan (on claude.ai, Settings, Billing, API credits, Link organization; the
link is made once); beyond them the key is billed at the API's usage rates. Signing in with the plan itself is reserved
to Anthropic's own applications: the [`agent-cli` provider](#claude-on-a-subscription-the-agent-cli-provider) drives
one of them. The example sets no `Temperature`: the current Claude generation refuses one, and Orkeon sends only what
the file sets. A key linked to an identity refuses every call that does not name its workspace: give it as
`Llm:WorkspaceId`, or under the profile (`Llm:Profiles:<name>:WorkspaceId`, which does not inherit the section's).

### Claude on a subscription: the `agent-cli` provider

- **Experimental**, in Orkeon (`ORKEXP010`, its ADR-020; [ADR 0034](adr/0034-orkeon-after-470.md) here), and for
  personal use: the subscription is that of whoever runs it.
- A profile written `"Provider": "agent-cli"` is answered by the `claude` command of this machine (Anthropic's agent CLI in print
  mode, `claude -p`), signed in to its own subscription. Orkeon keeps the history and the tools: the CLI runs with none
  of its own, and each tool call goes through Orkeon's pipeline and the permission gate as on any provider.
- The CLI gets no API key: Orkeon removes from its environment every `ANTHROPIC_*` variable and the three
  switches that send the CLI to a cloud vendor (Bedrock, Vertex, Foundry).
- A CLI that still runs on a key rather than its login is refused before it answers, and the call does not fall back
  (`Llm:AgentCli:RequireLogin`, `true`).
- Before the first run: `claude` on the `PATH`, signed in once (`claude /login`).
- Any mode but docker: Orkeon carries the provider since `1.5.0`, the pin `1.6.0` included, so the tool and source modes run
  it. The image has neither `claude` nor its login.
- Every verb of `orkeon` takes these settings, `orkeon runs list` among them (Orkeon #472).
- [`config/appsettings.agent-cli.example.json`](../config/appsettings.agent-cli.example.json) is the example: the
  Anthropic one, its default profile on `ANTHROPIC_API_KEY` and the key profiles `haiku` and `sonnet`, plus a profile
  `subscription` on `agent-cli` whose `Fallback` is `default`. Copy it, then `/config set llm.profile subscription`: every crew a command launches builds
  its agents on it.
- To keep the conversation on the key and send the agents alone to the subscription, set `/config set agents.profile
  subscription` instead and leave `llm.profile` unset: the turns of `/assistant` run on the default profile, the
  agents they spawn (the explorer, the writer, the verifier) and every crew a command launches on the CLI.
- To route on the subscription, the example declares `subscription-haiku` and `subscription-sonnet`, the same
  profile on the two cheaper models: `/config set route.ladder subscription-haiku,subscription-sonnet,subscription`,
  then `/route on`. The session's profile is the ceiling: under `agents.profile subscription` the agents are picked
  among the three. Each rung falls back on the key profile of its own model: `subscription-haiku` on `haiku`,
  `subscription-sonnet` on `sonnet`, `subscription` on `default`. A launch routed to a cheaper rung is then billed on
  the key at that rung's model, not at the dearest, when the subscription cannot answer. With `route.effort` on, the level picked
  reaches the CLI as `--effort` (Orkeon #488). The level holds for a CLI process: a launch at another level starts a
  process of its own, within `Llm:AgentCli:MaxProcesses`.
- The example needs `ANTHROPIC_API_KEY` as well: a session starts on the default profile, the fallbacks land on the
  key, and the host's own services (planner, Guardian, judges) stay on it.
- With no key at all, write `"Provider": "agent-cli"` in the `Llm` section itself, with no `Fallback`.
- `Fallback` moves a call to the profile on the key when the subscription is at its limit, which reaches Orkeon as
  a rate limit, and also when the call timed out (`TimeoutSeconds`) or the CLI's stream broke.
- `Llm:AgentCli` tells Orkeon how to start the CLI, shared by every profile on the provider:
  - `Engine`: `claude`, the only one;
  - `Command`: the executable, `claude` on the `PATH` or a full path;
  - `MaxProcesses`: CLI processes alive at once, 4 by default; past it an idle one is closed, never a wait. The
    explorers of one `explore_parallel` run four at once under `agents.explorer.profile`, and so do the verifiers of
    one `verify_claims` under `agents.verifier.profile`: with either profile on the CLI, keep `MaxProcesses` at 4 or above, so that each holds a
    process of its own and none closes another's between its acts;
  - `MaxToolResultCharacters`: the longest tool result handed to the CLI, 100000 by default;
  - `AutocompactTokens`: where the CLI would compact on its own, kept above every window since Orkeon compacts first;
  - `RequireLogin`: above.
- Cost: a call the CLI answered is priced at 0, so `/usage` and `/status` show `$0.0000` for it, never `unpriced`.
  What it would have cost on the API stays in the call's metadata as `agent_cli_notional_cost_usd`; Orkeon Code
  does not show it.
- A call that fell back is answered on the key: it is billed there and priced as any call of that profile.
- Options the CLI cannot receive are not sent, each warned about once per run: `Temperature`, `MaxTokens`, top-p and
  the penalties, a seed, stop sequences, a response format, a grammar, thinking switched off, switched on with no level or bounded by
  a budget, a level other than `low`, `medium`, `high`, `xhigh` and `max` (one of those, `/effort`'s, reaches
  the CLI as `--effort`), cache breakpoints, `Llm:WorkspaceId`, a tool call
  made required (`ToolMode` `Required`). An agent on this provider asks for no cache breakpoint, so that warning
  never comes from Orkeon Code: the CLI caches by its own rules.
- `compaction.prune` and the routing of `route.agents` are judged by the host's decision model, never by this
  provider: they need a [decision provider](decision-models-local.md) as on any other LLM.
- The answers may differ from the same model behind the API: the CLI's own system prompt surrounds Orkeon's.

The agent calls tools through every provider: the runtime's tool loop (`ctx.llm.act`) reads the tool calls of the
Anthropic and OpenAI formats, runs the read calls of a model turn (a spawn of a read-only agent among them) up to `MaxParallelToolCalls` at once and the
others one after the other, each call through the permission gate, and sends the results back in the provider's tool protocol. A tool result reaches the model cut at
4000 characters, 32,000 for `file_read`, 12,000 for the analysis tools.

## Settings Orkeon Code relies on

| Key | Why |
|---|---|
| `Orkeon:Security:PermissionGate:Enabled` = `true` | The host checks every tool call the model makes against the `/permissions` rules and the mode, and asks you when the mode says so ([what it does not see](permissions.md)) |
| `Orkeon:Cli:ScriptCommands:Limits:ExecutionTimeout` | Wall-clock limit of each script engine of `orkeon-repl`: a command's, and a crew's, so an `/assistant` turn's |
| `Orkeon:Cli:ScriptCommands:Limits:MemoryLimitBytes` | Memory limit of those engines: 64 MB by default, the example sets 2 GiB |
| `Orkeon:Scripting:Limits:ExecutionTimeout`, `Orkeon:Scripting:Limits:MemoryLimitBytes` | The same limits for `orkeon run`, the tool `orkeon-code run` runs a crew with (30 seconds and 100 MB by default; the example sets 30 minutes and 2 GiB). `orkeon-repl` does not read them |
| `Orkeon:Compaction:Prune:FillShare`, `KeepRecentMessages`, `HeadChars` | The numbers of `compaction.prune`: 0.4, 6 and 300 by default; `Enabled` is not read for it, the session key decides |
| `Orkeon:Tools:Shell:AllowInterpreters` | Lets `shell_command` run interpreters (`node`, `dotnet`, `npm`...), needed to build and test most projects |
| `Orkeon:Tools:Shell:ExtraAllowedCommands` | Commands added to the shell allow-list (`make`, `cargo`...) |
| `Orkeon:Tools:Shell:WindowsPaths:<virtual path>` | Under WSL, the Windows spelling of a mount (`"/workspace": "C:\\proj"`): a Windows program (`cmd.exe`, `code.exe`, `git.exe` of Git for Windows) run by `shell_command` gets its arguments and results in that spelling, where a Linux program gets `/mnt/c/proj` |
| `Orkeon:Tools:Shell:Confinement:Mode` | `Auto` (default: bubblewrap on Linux, Seatbelt on macOS, AppContainer on Windows, none inside a container), `None`, `Bubblewrap`, `Seatbelt` or `AppContainer` |
| `Orkeon:Tools:Shell:Environment:SessionBus` | Whether a confined shell (bubblewrap, Seatbelt, AppContainer) receives the session bus, `DBUS_SESSION_BUS_ADDRESS`, which the keyring credential helper of `gh` needs |
| `Orkeon:Tools:Shell:Environment:Propagate` | Names of variables added to the shell's allow-list |
| `Orkeon:Tools:ResultLimits:Limits:<tool>` | The cut of a tool's result, in characters |
| `Orkeon:Tools:ResultLimits:MaxParallelToolCalls` | The read calls of one model turn that run at once: 4 |
| `Orkeon:Rag:Retrieval:MinScore` | The score under which a passage is dropped, for every RAG search and not only the shared memory |
| `Orkeon:Tools:GitHub:Token` | The token of the `github` tool, read once when the tool is registered; prefer the variable below to a token written in a settings file, which the examples leave out |
| `Orkeon:Tools:GitHub:TokenVariable` | The environment variable the `github` tool reads its token from when `Token` is unset: `GITHUB_TOKEN` by default, then `GH_TOKEN` |
| `Orkeon:Tools:Browser:*` | The `browser` tool, which drives a browser installed on the host, with nothing to download: Firefox by default, or the one `Engine` names |
| `Orkeon:Tools:Bridge:*` | The tools a session in Docker sends to `orkeon bridge serve` on your machine: `Address`, `Allow`, `HostHeader`, `TokenEnvVar` ([Tool bridge](tool-bridge.md)) |
| `Orkeon:Cli:ConsoleStreaming:Enabled` | Streams the answer as it is generated |
| `Orkeon:Cli:Tui:Theme` | The palette the split-pane console starts on: `dark`, `light` or `none`; without it `dark`, or `none` under `NO_COLOR`. Any other value refuses the start. `/theme` changes it for the session |
| `Orkeon:Cli:ScriptCommands:MaxScripts` | Commands the loader keeps: 200 by default, above this project's command surface |
| `RateLimiting:*` | Request rate limits towards the provider |

What the table leaves out:

- **`Orkeon:Tools:ResultLimits:Limits:<tool>`**:
  - 4000, `file_read` 32000, `node_read` 256000, `shell_command` 10000, and 12000 for the twelve analysis tools
    (`dependency_graph`, `sub_graph`, `edge_list`, `codebase_search`, `symbol_detail`…), whose JSON
    puts `truncated`, the counts and the cursor first, so a cut result still says it is partial.
- **`Orkeon:Tools:Browser:*`**:
  - `Engine`: `firefox` by default, `chrome`, `edge`, `brave`, or `safari` on macOS. Since `1.6.0` it also takes `obscura`, a headless
    engine you install yourself, experimental, with a key of its own, `AllowPrivateNetwork` (`false` by default), that
    lets it reach the addresses of a private network. The actions and the answers are the
    same on each, and every answer names its `engine`.
  - `ExecutablePath` when it is not on the `PATH`, `Headless` to hide its window, which shows by default (without a
    display it starts headless), `Profile`, `AllowedProfiles` and `DeniedProfiles` for a profile other than the
    disposable one, `Lifetime`: `run` by default, the browser closes with the agent's turn.
  - With Chrome, Edge or Brave a named profile is the path of a folder, never a profile name; Safari has no `Headless`.
- **`Orkeon:Security:PermissionGate:Enabled` = `true`**:
  - The launcher turns it on unless the settings file says otherwise.
  - Without it no call is checked and the modes only shape the catalogue.
- **`Orkeon:Cli:ScriptCommands:Limits:ExecutionTimeout`**:
  - It stops while a tool call waits for your answer. 5 minutes by default.
  - A turn that indexes a large repository needs more: the example sets 30 minutes.
  - A `/dev-batches <code> F<n> --audit full` run can take about an hour (build 900 s, whole suite 900 s, three
    validations of 300 s each, plus the model's time): set 60 minutes or more for it.
- **`Orkeon:Tools:Shell:WindowsPaths:<virtual path>`**:
  - Unset, every program gets the Linux spelling.
- **`Orkeon:Tools:Shell:Confinement:Mode`**:
  - Confined, each shell command runs under `bwrap` (Linux, tool and source modes), network off unless
    `Confinement:AllowNetwork`, programs outside the system directories listed in `Confinement:ReadOnlyPaths`.
  - A `Confinement:ReadOnlyPaths` entry opens a host folder to the command, so the shell's read-only commands are
    then judged path by path and every `git` call executes, as without confinement
    ([Permissions](permissions.md#the-shells-reads)).
  - A command fails when it cannot be confined.
  - The examples set `None`.
  - A settings file without the key confines, outside a container.
  - `/dev-batches --concurrency` above 1 works under Bubblewrap from a runtime that binds a linked worktree's git
    dir.
  - On an older one git fails inside a batch's worktree, and the run refuses itself in one line.
  - Confined, the run's closing push reaches no remote (no network, `HOME=/tmp`, so no credentials): the run stays
    open with the `git push` command.
  - Push it from a terminal, then the next `/dev-batches` closes the run without pushing again.
  - See [SECURITY.md](../SECURITY.md).
- **`Orkeon:Tools:Shell:Environment:SessionBus`**:
  - `false` by default, since through the bus a command can start a process outside the sandbox.
  - An unconfined shell (`Confinement:Mode` `None`, the example settings) and the code sandbox receive it.
  - `SSH_AUTH_SOCK` and `XDG_RUNTIME_DIR` reach every shell, so git reaches a private remote through the ssh agent.
- **`Orkeon:Tools:Shell:Environment:Propagate`**:
  - A name holding a secret word (`KEY`, `TOKEN`, `SECRET`, `PASSWORD`, `PASSWD`, `PASS`, `CREDENTIAL`, `AUTH`,
    `PAT` as a whole segment), starting with `ORKEON_`, or whose value carries URL credentials is dropped with a
    warning.
- **`Orkeon:Tools:ResultLimits:Limits:<tool>`**:
  - A cut result ends with `[... truncated, N chars omitted. …]`.
  - `shell_command` bounds its own output: it keeps the head and the tail of each stream around that marker, says
    `stdout_truncated` or `stderr_truncated`, gives the whole length in `stdout_total_chars` and
    `stderr_total_chars`, and writes the output to `output_path`.
  - The audit of `/dev-batches` reads those fields, never the marker: a cut file list fails its gate, a cut diff is
    marked doubtful in its capture with the file that holds it.
- **`Orkeon:Rag:Retrieval:MinScore`**:
  - None by default, so a question with no answer still gets passages.
  - The examples set 0.6, measured on the shared memory's reference set with the local embedder: 0.5 still answered
    the question with no answer, 0.7 lost recall.
  - Its effect on a search in documents has not been measured, and another embedder has another scale.
- **`Orkeon:Tools:GitHub:TokenVariable`**:
  - The launcher's Docker mode hands `GITHUB_TOKEN`, `GH_TOKEN` and the variable named here to the container, each
    when it is set.
  - The native modes inherit the environment.
  - Without a token the tool's description says where to set it.
  - A token shows as `***` in results and logs, and neither key takes a variable reference.
- **`Orkeon:Tools:Browser:*`**:
  - `host` keeps it open with its tabs from one turn to the next, one browser per profile, until `close`, the window
    is closed by hand or the console stops.
  - A browser the `host` keeps stays open when the session switches to `plan` or `dontAsk`, which withhold the tool:
    the agent cannot drive it from there.
  - It needs Orkeon `1.5.0` or later: the tool and source modes run it on your machine; in docker mode the
    [tool bridge](tool-bridge.md) carries it into the container, since the image has no browser.
- **`Orkeon:Cli:ConsoleStreaming:Enabled`**:
  - The example enables it.
  - A command prints nothing more once the answer streamed.
  - With `/dev-batches --concurrency` above 1, each batch's streamed answer comes line by line: on the plain console
    prefixed by its ticket (`[t2] `), the foreground answer alone as it arrives.
  - In the TUI on the batch's own screen, without the prefix.

### How long a turn may last

 Two limits bound an `/assistant` turn, and the first one reached ends it:

- the script engine's `ExecutionTimeout` above, which stops while a question waits for you;
- The main-loop crew's own budget, written in its code (`src/crews/main-loop/domain/turn-budget.ts`): 200 tool
  calls, 700k context tokens, 12 spawned agents and 30 minutes of wall time, which stops while a tool call waits
  for your answer.
  - The context is counted once: each call charges its completion plus the lesser of what its prompt grew by and
    the part of it the provider's cache did not serve, so a turn of n calls on a context of c tokens spends about c
    plus its completions, never its whole context again at each call, whether the cache served all of it, a part
    or none.
  - That clock is Orkeon's and, like the engine's, it stops while the gate waits for your answer: only the model's
    own work counts, and a question left unanswered does not end the turn.
  - When the context tokens reach the limit the turn runs no further tool: the model makes one last call without
    tools, its answer is shown under a line saying the turn stopped on its budget, and only a last call that fails
    or answers nothing ends the turn in an error.
  - A tool-call or wall-time limit still ends it in an error.

`Orkeon:Cli:ScriptHost:RunCrewTimeout` (10 minutes by default) bounds only a crew a command waits for (`runCrew`);
Orkeon Code starts every crew with `runCrewAsync`, which it does not bound, so the example leaves it out.

## Session settings

Inside the REPL, `/config` lists, reads and writes the session keys, stored in the project's `.orkeon/config.json`.
`/config keys` lists them all.

| Key | When omitted | Effect |
|---|---|---|
| `permissions.fallback` | `default` | the mode used when neither a prefix nor `/mode` chose one |
| `tools.extra` | | the extra tools offered to the model ([below](#extra-tools-mcp-servers-and-plugins)) |
| `voice.reply` | | reads each answer aloud ([speech output](speech.md#speech-output)) |
| `answer.language` | | the language the assistant answers in (the main loop follows a request written in another one), the one `/analyze` writes its synthesis in, and the one the `/dev-*` commands (`/dev-spec`, `/dev-change`, `/dev-learn`, `/dev-plan`, `/dev-implement`, `/dev-verify`, `/dev-batches`) write their questions, options, prose files (spec, plan, sheets, reports), review questions and audit findings in (ids, severities, verdicts and the labels code reads back stay as they are, the code, comments and test names a batch writes follow the repository's conventions, and the lines `/dev-learn` proposes follow their owner file); unset, each of them falls back on the language its [prompts](crew-prompts.md) name |
| `compaction.trigger` | the window minus the room one turn needs | the token count at which the automatic compaction runs |
| `compaction.prune` | `off` | the host's decision model prunes the stale tool results of a turn in progress and of the acts of the dev crews, and the least relevant sections of the joined reports of `explore_parallel` past 32 000 characters |
| `route.agents` | `off` | at each launch of a crew, the host's decision model picks the cheapest profile of `route.ladder` that fits the command; inside a crew, the same for the act of a reviewer or of the auditor, and for the agents a turn spawns (the explorer, the writer, the verifier), each under its kind's `agents.<kind>.profile` |
| `route.effort` | `off` | the pick of `route.agents` chooses the thinking level too, in the same call: one of the host's levels, never above the one `/effort` stored, any of them when `/effort` stored none; nothing is asked for a launch or an act left with a single rung |
| `route.turn` | `off` | the main turn's own act is routed as `route.agents` routes the agents it spawns: a profile of `route.ladder`, never above the turn's `llm.profile` nor under the floor `.orkeon/route-rules.json` sets for the crew `main-loop`; with `route.effort` on, the thinking level too, never above the one in place; nothing is asked while `route.agents` is off, nor under a `/model` override |
| `route.turn.minEffort` | none | the lowest thinking level `route.turn` gives the turn's act (`low`, `medium`, `high`, `xhigh` or `max`): a level picked under it is raised to it, never above the level in place |
| `route.turn.unsure` | none | the rung of `route.ladder` the main turn's own act takes when the pick of `route.turn` is not sure enough, in place of the turn's profile, which is then taken only on a sure pick; a level the pick was not sure of either is then `route.turn.minEffort`; a name that is no rung of the ladder is ignored |
| `route.ladder` | `small,large` | the host's LLM profiles the routing picks among, cheapest first |
| `verify.rank` | `off` | the host's decision model names first, among the claims `verify_claims` confirms, the one the answer rests on most, as the line the turn reads itself |
| `skills.suggest` | `off` | the host's decision model adds to a turn the project's skills that fit its request |
| `dev.workDir` | the repository pack's `layout.work`, else `workbench` | the work folder the dev steps read and write, relative to the checkout |
| `dev.prAuto` | `false` | `/commit` and the close of a dev step prepare the pull request as `--pr` does, without being asked |
| `memory.dir` | `.orkeon/memory` | the [shared memory](shared-memory.md)'s folder, relative to the project |
| `memory.project` | the `origin` remote's name, else `local` | the project the entries name and the index collection `memory-<project>`, a kebab-case name |
| `memory.autoAdmitAudited` | `false` | `/memory admit` admits a candidate an audit backs without asking |
| `paths.deny`, `paths.allow` | | the paths no tool of the model reads or writes, and the only paths it may reach ([permissions](permissions.md#the-path-lists)) |
| `review.lenses` | all three | the lenses of `/review`, comma-separated among `correctness`, `security` and `style` |
| `llm.profile` | the host's default model | the host profile the main turn runs on, and every crew's agents unless `agents.profile` is set ([the LLM](#the-llm)) |
| `agents.profile` | `llm.profile` | the host profile of every agent but the main turn's: the crews the commands launch and the agents a turn spawns (the explorer, the writer, the verifier), unless `agents.<kind>.profile` pins a kind ([the LLM](#the-llm)) |
| `agents.explorer.profile` | `agents.profile` | the host profile of the explorer a turn spawns, its ceiling under `route.agents` ([the LLM](#the-llm)) |
| `agents.writer.profile` | `agents.profile` | the host profile of the writer a turn spawns, its ceiling under `route.agents` ([the LLM](#the-llm)) |
| `agents.verifier.profile` | `agents.profile` | the host profile of the verifier a turn spawns, its ceiling under `route.agents` ([the LLM](#the-llm)) |
| `advisor.model` | the session's own, which makes it a self-review | the model of `/advisor`'s second opinion |
| `commit.requireConfirm` | `true` | `false` lets `/commit` run without its confirmation, as `--yes` does |
| `spinnerVerbs` | | |

How some of them are set:

```text
/config set answer.language French
/config set compaction.trigger 90k
/config set compaction.prune on
/route on
/config set route.ladder small,large
/config set route.effort on
/config set verify.rank on
/skills suggest on
/config set dev.workDir backstage/tasks
/config set memory.dir docs/memory
/config set paths.deny /workspace/secrets, tests/fixtures/real
/config set llm.profile guarded
```

What the table leaves out:

- **`compaction.prune`** needs a [decision provider](decision-models-local.md) on the host; the mechanism is in
  [How a turn runs](turn.md#compaction-and-memory).
- **`route.agents`** is also set by `/route on`; see [Routing a crew to a profile](turn.md#routing-a-crew-to-a-profile).
  The ceiling of the pick is `agents.profile` when set, else `llm.profile`; for an agent the main turn spawns, its
  kind's `agents.<kind>.profile` first. A launch with a single rung to choose
  from (a session on the lowest rung, or a rule's floor at the session's rung or above it) asks nothing.
- **`route.effort`** asks nothing unless `route.agents` is on, nor for a launch or an act left with a single rung. The
  levels it picks among are the host's (`Orkeon:Decision:Effort:Levels`; `low`, `medium`, `high` when the host lists
  none): with no `/effort` stored, any of them.
  - The runtime refuses the level part of a pick when the host lists no level at or below the one `/effort` stored
    (`/effort low` on `medium,high`; `/effort xhigh` on `low,medium,high` is not refused). The routing is not lost:
    one warning, `route.agents is on and the runtime refused the pick of the profile with a thinking level: the
    profile is asked again without one, and the level /effort stored stays in place (<message>)`, then the profile
    is asked again alone.
  - The acts of one crew run warn once, at the first act, and the acts after it ask the profile alone. A crew run
    is one crew body, one `/dev-batches` run (its reviewer and every batch audit) or one main turn (the agents it
    spawns: explorers, verifiers, the writer). Acts started together ask the level once: the first act that asks one is the only one to ask it until
    its answer is in, and the others wait for it, then ask the profile alone if it was refused; each act still makes
    its own pick. The launch of a crew by a command has its own: a routed crew warns at its launch, then once more in
    its run if its acts are routed.
  - Any other refusal (a rung the host does not declare, a floor, a fallback) is one warning, `route.agents is on and
    the runtime refused the pick: nothing is routed, the session's profile stands (<message>)`, and no second call.
- **A stored `route.ladder` that is no ladder** (a hand-edited file: one name, a name twice, a malformed name) is
  routed on `small,large`, and said. With the routing on and a decision model on the host, each launch warns, routed
  or not (the warning comes before the checks of a profile off the ladder and of one rung left), as does the first
  act of each crew run: `route.agents is on and route.ladder is '<value>', which is no ladder: the ladder
  small,large is used instead`. A bare `/route`, with the routing on or off, adds the line `⚠ route.ladder is '<value>', which is no ladder: the ladder small,large is used instead.
  Set it to two rungs or more, each once, or unset it.` A value that is not a string (an array, a number written by
  hand) reads as unset, as for every key, with no warning.
- **A ladder of three rungs**: [`config/appsettings.anthropic.example.json`](../config/appsettings.anthropic.example.json)
  declares the profiles `haiku`, `sonnet`, `opus` and `fable`; `/config set route.ladder haiku,sonnet,opus` orders
  three of them for the routing. A fourth rung is taken, and
  [measured](decision-models.md#measured-ladders-of-two-three-and-four-rungs) to decide fewer requests while sending
  the hard ones to the dearest model.
- **A bare `/route`** with the routing on makes one test pick, with the bounds a launch of the session sends: the
  ladder, and the launch profile (`agents.profile`, else `llm.profile`) as the ceiling and the fallback; no rule's
  floor ([ADR 0042](adr/0042-route-review.md)). It asks nothing with the routing off, without a decision model, and
  when a launch would ask nothing: a launch profile off the ladder or on its lowest rung.
  - With `route.effort` on, the test pick asks the level a launch would ask. When the runtime refuses that level
    part, the pick is made again for the profile alone (two calls, in that case only), the state shown is the
    profile's, and the line `⚠ route.effort is on and the runtime refuses the level /effort stored: route.effort picks
    no level, a launch asks for its profile alone (<message>).` comes under the status. It comes before the
    warnings of a ladder that is no ladder and of a launch profile outside the ladder.
  - What follows `decision model:` is one of eight states:

    | When | `decision model:` |
    |---|---|
    | the pick answered, sure or not (an unsure pick moves nothing), or the routing is off and a model is configured | `present` |
    | no decision model configured | `absent, nothing is routed` |
    | the decision model gave no answer, or the call threw | `configured, but it gave no answer to a test pick just now (a server that is down, a key refused): nothing is routed until it answers` |
    | the runtime refused the pick (a rung the host does not declare among the causes) | `configured, but the runtime refused a test pick on the ladder just now: nothing is routed until it accepts one (<message>)` |
    | the pick gave nothing back | `configured, but the test pick gave nothing back just now (a host without the pick, a cancelled call, a reply that does not read): nothing is routed until it does` |
    | the runtime's circuit was off, or it had no ladder | `configured, but the runtime asked it nothing for a test pick just now (its decision circuit is off for this run): nothing is routed` |
    | the launch profile is off the ladder; no call | `configured, not tried: a launch of this session asks it nothing, its profile being off the ladder` |
    | the launch profile is the lowest rung; no call | `configured, not tried: a launch of this session asks it nothing, <key> being '<profile>', the lowest rung, which no pick lowers` |
- **`compaction.prune`, `route.agents` and `route.effort` run in every mode**: Orkeon `1.6.0`, the pin and the release, has the
  pruning and the pick, its thinking level included, a pruned turn that does not fail on Anthropic (Orkeon #498), and
  the level reaching the `agent-cli` provider ([above](#claude-on-a-subscription-the-agent-cli-provider)).
- **`verify.rank`** asks nothing for fewer than two confirmed claims, and needs a
  [decision provider](decision-models-local.md) on the host; without one each call logs a warning and the verdicts
  come back as they are. See [The verifier](turn.md#the-verifier) and
  [ADR 0052](adr/0052-decision-model-in-fan-out.md).
- **`skills.suggest`** is also set by `/skills suggest on`; see
  [Suggesting skills for a turn](turn.md#suggesting-skills-for-a-turn).
- **`dev.workDir`** serves `/dev-status` and `/dev-learn` too. `/commit` reads it as well, and leaves the work folder
  out of a commit unless a path inside it is named.
- **`dev.prAuto`** writes the pull request's body under `<work>/pr-<slug>/PR.md`. The pull request is then opened
  with the runtime's `github` tool when the host offers it, the session allows it and the tool has a token
  (`GITHUB_TOKEN`, [settings](#settings-orkeon-code-relies-on)). Otherwise the `gh pr create` command to type is
  printed, with the reason.
- **`memory.dir`** is never under `.claude/` or `.git/`, and never the agent memory's `.orkeon/agent-memory`.
- **`paths.deny` and `paths.allow`** are comma-separated, in any spelling of the host. They are matched on the
  virtual spelling, a deny winning, and applied at the next start.
- **`llm.profile`** names an LLM profile, or a decision profile with Jev in front.
- **`agents.profile`** takes the same names. It moves the agents and leaves the turns of `/assistant` where they are.
- **`agents.<kind>.profile`** takes the same names too, and moves the spawned agents of that kind alone.

### Commands that change how the next turns run

`/model`, `/effort`, `/passes` (an alias of `/review`), `/fast`, `/proactive` and `/output-style` change how the next
turns run.

`/effort` also asks the provider for thinking. The stored level is sent as the act's `effort` by `/assistant`, by
every dev step (`/dev-spec`, `/dev-plan`, `/dev-batches`) and by the agents these start; the session sends none
while no level is stored, and the host's own `Llm:Thinking:Effort`, when it sets one, then goes out alone. The levels
are `low`, `medium`, `high`, `xhigh` and `max`. Orkeon Code sends the level as stored and the runtime judges it: a
level the provider's field or the model does not take (`Llm:ModelCapabilities`) is sent as the highest one below it
that both take, or the lowest of them when none is below; none at all when they share none. The runtime's log says
so.

`/effort` reads that judgement from the runtime, for the model the session's turns run on: its `/model` override,
else the host's own model.

- `/effort show` lists the levels the model takes (`glm-5.3 takes low, high, max`) and, for a stored level it does
  not take, the level sent in its place. With no level stored, it names the level the host's `Llm:Thinking:Effort`
  asks for, and what it becomes: `provider thinking: not requested by the session; the host asks for 'medium' —
  'medium' is sent to glm-5.3 as 'low' (it takes low, high, max)`. On a model the capability table does not know,
  it says that the level, stored or the host's, goes out unchecked; that case gets no warning.
- Setting a level the model does not take stores it all the same, since the iterations follow it, and warns:
  `⚠ effort: 'medium' is sent to glm-5.3 as 'low' (it takes low, high, max).` A level the runtime does not send
  at all reads `⚠ effort: 'high' is not sent to <model>.`, with the levels the model takes when the table knows it
  and the level is not one of them.
- Under a `/model` override, the dev steps and the sub-agents still run on the host's own model: when the level
  does not go as asked there, and not the way the first line says, a second line says so, `⚠ effort, dev steps and sub-agents (the host's model):
  …`. `/effort show` says the same under its thinking line (`dev steps and sub-agents (the host's model): …`), for
  the stored level, else for the host's own.
- Under an `agents.profile` the dev steps and the sub-agents run on that profile: the second line judges it and names
  it, `⚠ effort, dev steps and sub-agents (the profile '<name>'): …`, whenever it is not the profile the turns run on.
  `/config set agents.profile <name>` gives the warning as `/config set llm.profile` does.
- A kind whose `agents.<kind>.profile` names a profile is judged on that profile. `/effort show` gives it a line of
  its own under the thinking line, whether the level goes as asked there or not
  (`explorer agents (the profile 'haiku'): the level goes as asked`); setting a level adds
  `⚠ effort, explorer agents (the profile 'haiku'): …` when it does not go as asked there and not the way the first
  line says.
- The panel of a bare `/effort` marks each level that would be sent as another one, or not at all.
- `/model` gives the same warnings after a switch or a reset, and `/config unset llm.profile` when the turns go
  back to that model. When the panel of `/model` changes the model and the effort together, only the new level is
  judged, on the new model.

Under an `llm.profile`, the model judged is the profile's: `/effort`, `/model` and `/config set llm.profile <name>`
speak of it. A bare `/route`, under a profile or not, adds a line per rung of the ladder with what its model takes
(`small: glm-5.3-flashx takes low, high, max`), or what the stored level becomes on it. A profile the host does not declare
gets no line and no warning: the commands check the name against the runtime's list first (`llm.profiles`, Orkeon
#364), without case. The log line of a turn names the level sent, under a profile too, since it is judged on the
running agent: `act — effort: medium (sent as 'low' to glm-5.3), maxIterations: 40`, or with no level stored, `act —
effort: none stored, the host asks for medium (sent as 'low' to glm-5.3), maxIterations: 40`.

A role or a routed crew may run on another model again: the warnings speak of the session's targets only.

### What the user settings narrow

- `permissions.fallback`, `tools.extra`, `memory.autoAdmitAudited`, `dev.prAuto` and `paths.allow` set in the
  project file are narrowed by the `orkeonCode` block of the user settings (a project `true` over a user `false` or
  no value is dropped, as is an allow entry outside the user's list, with a warning): `/config set` writes such a
  value, then says, under "persisted", that it is ignored and where your own setting goes, and `/doctor`'s row
  `settings: project file` names it.
- `/config set --session` is not narrowed.
- `paths.deny` set in the project file adds to the user's list instead.
- Both lists, with the host the launcher wrote to `/user-config/launch.json`, are read once at the start:
  `/doctor`'s row `host: paths` shows the host, each mount's base, the lists as they apply and every entry or file
  it could not use, and a change of `paths.*` applies at the next start.

### The start script

- At the REPL's start the runtime runs the file its key `Orkeon:Cli:Session:StartScript` names, once, and puts what
  it prints before the first request you type.
- The launcher sets it to `/tmp/orkeon-code/session-start.ork.ts`, a copy of `scripts/session-start.ork.ts` made at
  every start: it names the state files of the dev batches a compaction wrote in the last 7 days
  (`.orkeon/dev/<code>/state-F<n>.md`, with the first open step) and the batches Code's event log leaves open.
- It prints nothing when there is none.
- What it printed goes with the first line typed without a `/`: when that line waits behind a turn begun with
  `/assistant <request>`, its `Launching queued [t2]: …` line shows the whole start block before the request: the
  `[Session start script: …]` header, the printed lines, then the script's own source under `[Script source]`, up to
  `[End of session start script]`. A waiting line dropped or refused takes that block with it.
- Set `Orkeon__Cli__Session__StartScript` to another virtual path to run your own, or, on Linux and macOS, to an
  empty value to run none.
- Make it a `.ork.ts`, which the runtime runs through its script host: any other file goes to `sh` through
  `shell_command`, which fails here (`.sh` files are refused, `sh` is not among the shell's commands, and in tool
  and source modes the shell reads the host's `/tmp`).
- `sh scripts/session-start.sh <project>` prints the same lines in a terminal.

### Keys of the repository pack

The repository pack (`.orkeon/repo.yaml`, else the harness's) can also give `tests.trait_pattern`, an Orkeon Code key
the harness ignores: how a test names the sheet id it covers, which the gate of a batch's audit (`/dev-batches <code> F<n> --audit`) looks for under the test
roots. It is one line holding `<id>` exactly once and `<name>` at most once; `<name>` stands for `tests.rule_trait`,
which it then needs. At most 80 characters, no tab and no single quote; a run of spaces matches any number of
spaces. Without it, `tests.rule_trait` alone gives the default `[Trait("<name>", "<id>")]`. A Node repository, whose
tests then carry `// rule: BR-01`:

```yaml
tests:
  rule_trait: rule
  trait_pattern: "// <name>: <id>"
```

It can also give `layout.test_files`, another key the harness ignores: the test files that sit beside the code, as
gate patterns (`*` matches any run of characters, `/` included). `/dev-batches` counts a path as a test file when
it lies under `layout.tests` or matches one pattern: the implementer may not write it, the test author may, and a run
needs one of the two keys. A Node repository whose tests sit beside the code:

```yaml
layout:
  domain: src
  test_files: ["src/*.test.ts"]
```

`layout.tests` never names a source root (`tests: src` beside `domain: src`): both roles would be refused that folder,
and reading the pack reports it as an issue (⚠ at the start of `/dev-batches`).

### A folder of several repositories

The dev chain also runs from a folder that is not a repository itself but holds several, each a direct subfolder
whose own git root it is ([ADR 0054](adr/0054-repositories-under-the-workspace.md)). The first 50 visible
subfolders, in name order, among the first 1000 entries listed, are probed; a symlinked or nested repository is not counted, and a folder git places
inside a larger repository is still refused.

- The work folder and the dev state stay in the opened folder: `<work>/<code>/` and `.orkeon/dev/<code>/`, the work
  folder from `dev.workDir`, else the opened folder's own pack, else `workbench/`.
- Each repository keeps its own pack, read under its folder (`app/.orkeon/repo.yaml`, else `app/.claude/harness/packs/`);
  its build outputs are left out of the inventories, under its folder.
- `/dev-spec`, `/dev-change`, `/dev-plan` and `/dev-learn` run from the opened folder. `/dev-change` from an issue
  names its repository: `app#12`, or `owner/repo#12`; a bare `#12` is refused, and `app#12` offers the
  repro commands of `app` alone. A repository is named by its folder's name as it is, a space or a leading `_`
  included, as is the one before a repro command (`app x: npm test`). The plan writes each repository's
  commands and layout, gives every batch one repository on a single `**Repository**: <name>` line (a second one is
  a format problem), and its sheet writes its paths relative to that repository. A plan never anchors a file under a
  repository's `.claude/` or `.orkeon/`, nor a test project through `..`.
- `/dev-learn` reads a harness owner through the deployed copy of the repository that holds it
  (`lib/.claude/rules/<file>`), after the opened folder's own.
- `/dev-implement` and `/dev-verify` typed there are refused, as are `/dev-batches <code> F<n>` and its `--audit`: `/dev-batches <code>` runs each batch under a worktree
  of its repository (`app/.orkeon/worktrees/<code>-F<n>`), even at `--concurrency 1`, seeded with that repository's
  pack and merged into that repository's work branch. Its branch pattern is the repository's pack's, else the opened
  folder's. A wave's batches, `--concurrency` at most in all, run at the same time whatever their
  repository.
- The preflight checks git in each repository whose batches remain, and stops on a sheet whose repository is not
  its batch's in the plan. The close pushes each repository the plan changes and opens, or hands over, one pull
  request per repository, its body under `<work>/pr-<repository>-<branch>/PR.md` (the branch's `/` as `-`); run again after a close that failed part way,
  it skips the repositories already closed. A repository's close follows the same branch pattern as its batches, and
  it stops (BLOCKED) while a batch names no repository or one the folder does not hold.
- Each repository must ignore `.orkeon/` and the work folder, whose copies seed its worktrees: a line `.orkeon/` and
  a line `<work>/` in `<repository>/.git/info/exclude` do it without touching its `.gitignore`. The local settings
  and the memory a repository does not ignore are not seeded into its worktrees, and a ⚠ line says so. `/dev-status` cannot check this from the opened folder: `/dev-batches` stops
  (BLOCKED) until each repository ignores both.

## Extra tools: MCP servers and plugins

The REPL connects the MCP servers of Orkeon's `MCP:Servers` settings and loads the plugins of its `Plugins` section
([Orkeon MCP documentation](https://github.com/Orkeon/orkeon/blob/main/docs/architecture/mcp.md)); their tools join
the host's. The assistant uses one once the session key `tools.extra` names it:

| Key | Value |
|---|---|
| `tools.extra` | Entries separated by commas or spaces, each `<name>` or `<name>:<read\|write>`. Without a class, a tool is a write. Omitted: no extra tool |

The class decides which modes offer the tool: `read` in every mode, `write` in `default`, `acceptEdits` and
`bypassPermissions` only. Mark `read` only a tool that changes nothing and sends nothing off the machine. The
[permission gate](permissions.md#extra-tools) still decides each call. `/config set` refuses an entry that is not the
notation, that names a built-in tool, or that names a tool twice.

- A server's declaration (`MCP:Servers:<id>`) also takes `CallTimeout` (`00:01:00` by default: a call
  past it ends as a tool error; the [speech server](speech.md#speech-to-text) gets 15 minutes) and `ConnectTimeout`
  (30 s).
- `Tools:Allow` and `Tools:Deny`, which filter the server's tools before they are registered, so a denied tool is
  absent for `tools.extra` too, which warns of it (never deny `record_and_transcribe`, `speak` or `stop_speaking`:
  `/voice` and `/say` call them).
- `Headers` (a value `env:VAR` reads the variable; a transport header is refused) and `Auth` (`Bearer`, `Basic`, or
  OAuth 2 client credentials and device code, the secret read from an environment variable, the device code shown on
  stderr).
- A `Url` that carries credentials must be https or loopback.
- `Transport: Sse` is the Streamable HTTP transport: a server that speaks only the 2024-11-05 HTTP+SSE transport no
  longer connects.
- A plugin is a folder `<name>/` under the `Plugins` directory, holding `plugin.json` (`name`, `version`,
  `orkeonVersion`, `entryAssembly`, `tools`) beside its assembly.
- A flat `.dll` is refused, and `dotnet new orkeon-plugin` scaffolds the folder.

For instance, the speech server this repository ships ([below](speech.md#speech-to-text)) registers six tools, three of
which fit the list: `transcribe_audio`, `list_audio` and `whisper_info`. The other three, `record_and_transcribe`,
`speak` and `stop_speaking`, serve `/voice` and `/say` and stay out of it. Once the server is connected:

```text
/config set tools.extra transcribe_audio:read,list_audio:read,whisper_info:read
```

A name is matched against the names the host registers, case-insensitively as Orkeon matches them, and the turn
uses the registered spelling: an MCP server's `get-file-contents` is listed as `get-file-contents` (in any case), not
`get_file_contents`; `/debug-tool-call list` shows the registered names. `/permissions` shows the extra tools, the
ones the host does not register, and the entries it ignores; every turn warns about a listed tool the host does not
register, and leaves it out. In docker mode, a `Stdio` server's command
runs inside the container.

## Sessions

The REPL saves the conversation after each turn and when it ends (`Orkeon:Cli:Session:Persist`, `true` in the example
settings), and the launcher keeps it outside the project: in `~/.orkeon-code/projects/<project>/` once installed,
`.crew-output/projects/<project>/` in a clone, `<ORKEON_CODE_STATE>/projects/<project>/` when that variable is set.
`<project>` is the folder's name and a short hash of its path, so two projects of the same name never share it;
`project.json` there names the path. Nothing is written under the project's `.orkeon/sessions`: `/doctor` warns when it finds sessions there.

| Start | What it brings back |
|---|---|
| `orkeon-code` | A fresh session: the last one moves to the project's `history/` first |
| `orkeon-code --continue` (`-c`) | The session you quit |
| `orkeon-code --resume` | The saved sessions, newest first (number, date, messages, id, title or first request), then asks which one |
| `orkeon-code --resume <number, id or words>` | That one, without asking; when several match, they are listed and it asks which one |

- Without a terminal, `--resume` alone prints the list and exits with code 2.
- The newest 50 saved sessions are kept (`ORKEON_CODE_SESSIONS_KEEP`, 1 to 9999), with at most 5 versions of each. Each is dated by
  its last save. A file that cannot be read is listed as `(unreadable)` and never deleted as a duplicate.
- A session resumed and carried on replaces the version it came from. When the newer one does not hold all the messages of
  the older (after `/clear`, `/rewind` or a compaction), both are kept, the older marked `(earlier copy)` by the launcher.
- A session without a message is not kept.
- A second start while a session is open on the same project warns, leaves the open one alone and keeps its own
  beside it, in the history from the next start.
- A number, an id and words are read the same way by `/resume` and `--resume`. Digits alone are a number of the list (1 is the
  newest), else the start of an id. The start of an id is enough; from 8 characters it wins over words. Words are
  searched in the titles and in the requests you typed, case aside, and all of them must be there. Accents are ignored
  too, except by the bash launcher.
- Inside the REPL, `/resume` opens a panel over the newest 50 saved sessions. Each line shows how long ago the session
  was saved, its number of messages, its title (`/rename`) or else its first request, and its last request. Enter
  resumes the one selected, Esc changes nothing. `/resume <words>` resumes the one session that matches, or offers those
  that do. `/resume show`, and `/resume` on a console without panels, list the newest 10.
- The session is resumed in place: the session of now is archived first, when it holds a message, and `/resume` shows it
  at once. Then the chosen one replaces the conversation, its state and its title; its last request and answer are
  shown, and the next turn continues it. While a turn or a compaction runs, or a line of yours waits, nothing is resumed.
- The line editor's history (the up arrow) is not kept.

- The typed memory (`/memory`, and the facts a compaction saves) is kept per project too, in
  `<Orkeon:Cli:Memory:RootDirectory>/<project>/memory.json`: `Orkeon:Cli:Memory:Persist` is `true` in
  the example settings, and the REPL turns it on when the key is absent.
- `orkeon run` keeps it only when the settings say so, and without it the memory ends with the process.
- The launcher sets `RootDirectory` to `/memory`, the `memory/` folder beside the sessions, outside the project, so
  neither git nor the file tools see it.
- `/clear` and a new session leave the memory in place, and `/memory delete` removes an entry.
- Without the REPL (`orkeon run`, `orkeon-code run`), the example settings name
  `/workspace/.orkeon/typed-memory`: the runtime's default, `/workspace/.orkeon/memory`, is the folder of the
  [shared memory](shared-memory.md), which the typed memory must not enter.

`--llm-log` among the REPL arguments writes the LLM log to `<project state>/llm-logs`, never into the project;
`--llm-log-path <folder>` is passed as given and wins over a bare `--llm-log`.

## Launcher environment

| Variable | Effect |
|---|---|
| `ORKEON_CODE_MODE` | `docker`, `tool` or `source` |
| `ORKEON_CODE_SETTINGS` | Settings file |
| `ORKEON_CODE_MODEL` | Model for this run |
| `ORKEON_CODE_AUDIO_DIR` | Folder of audio and video files: turns [speech-to-text](speech.md#speech-to-text) on (tool and source modes) |
| `ORKEON_CODE_VOICE` | `1`: opens the microphone to [`/voice`](speech.md#dictation) and the speaker to [`/say`](speech.md#speech-output) (with `ORKEON_CODE_AUDIO_DIR`) |
| `ORKEON_CODE_STATE` | Where `/output`, `/tmp`, `/user-config` and the transcripts live (default `.crew-output/` in a clone, `<home>/projects/<project>` in an install); the [sessions](#sessions) and the typed memory go under its `projects/<project>/` |
| `ORKEON_CODE_SESSIONS_KEEP` | How many saved [sessions](#sessions) a project keeps (default 50) |
| `ORKEON_CODE_HOME` | An install's own folder: its `appsettings.json`, its `trusted-folders.json`, its state and its demo repository (default `~/.orkeon-code`). A clone reads its `appsettings.json` and `trusted-folders.json` there too |
| `ORKEON_CODE_IMAGE` | Another runtime image (docker mode) |
| `ORKEON_REPL` | The command line that starts the REPL (tool mode) |
| `ORKEON_CLI` | The command line of `orkeon run`, the first runner of [`orkeon-code run`](headless.md#one-shot-from-a-shell) |
| `ORKEON_CODE_RUNTIME_DOWNLOAD` | `1`: downloads the runtime the package names without asking, also with no terminal ([Getting started](getting-started.md)) |
| `ORKEON_SOURCE` | Orkeon checkout (source mode) |
| `ORKEON_SOURCE_FOLLOW_PIN` | `0`: never moves the checkout of `ORKEON_SOURCE` to the pin, which the launcher otherwise does when the checkout is clean |
| `ORKEON_ESBUILD_PATH` | esbuild binary (tool and source modes) |
| `ORKEON_CODE_TRUST` | `1`: starts an untrusted folder without a terminal, only when `CI=true`, storing nothing ([Trusted folders](permissions.md#trusted-folders)) |

The launcher also exports `Orkeon__Security__PermissionGate__Enabled=true` and `Orkeon__Cli__Session__Persist=true` unless
they are set already (the settings file still wins over them), `ORKEON_Orkeon__Cli__Session__SessionsDirectory=/sessions`
and `ORKEON_Orkeon__Cli__Memory__RootDirectory=/memory` (which win over it), and, in tool and source modes,
`ORKEON_ALLOW_EXTERNAL_MOUNTS=1`, so the REPL, started from the project, accepts the `/output`, `/tmp`,
`/user-config`, `/sessions`, `/session-history` and `/memory` mounts of the state directory. `/permissions` says whether the gate is on.
