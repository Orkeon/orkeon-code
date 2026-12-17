// The adapters bound to the runtime's `tools` global, and the session and config
// services built over them, for the entry points to wire into the application
// (the commands' _lib takes them as parameters). The only module of this folder
// that imports globals.ts:
// the adapters themselves take the tools as a parameter, so their tests run them
// over tests/support/fake-tools.ts. The CrewHost adapter (crew-host.ts) is not
// here: it reads the command context, which each command receives, not a global;
// nor are the Llm (llm.ts) and RunState (run-state.ts) adapters, which read the
// context each agent body receives. The tool catalogue reads both: the `tools`
// global for the calls, the context's `tools` service for the registered names.
//
// Each factory takes the tools it calls, the global by default: an agent body that may run beside others (a
// parallel /dev-batches) passes its own `ctx.tools`, held to its working root, since the global refuses a call
// from code while agents with different roots run. The file, shell and config ports also take that root, to
// keep naming the checkout `/workspace` (shared/domain/dev/path-rebase.ts). `Rag` stays the global: its
// namespace is not a tool call and is never refused.

import type {
  AnchorIndex, Chooser, Clock, CodeIndex, CostIndex, DecisionModel, Files, HumanInput, Llm, Logger, MemoryStore, Progress,
  SessionHistory, SessionStore, SharedMemory, Shell, ShellJobs, Telemetry, ToolCatalogue,
  ReasoningReader,
} from "../../application/ports.ts";
import type { CompactDeps } from "../../application/compaction/compact-session.ts";
import { writeWorkflowState } from "../../application/workflow/workflow-state.ts";
import { createConfigStore } from "../../application/config-store.ts";
import type { ConfigStore } from "../../application/config-store.ts";
import { readHostContext } from "../../application/host-context.ts";
import { bindHostContext, orkeonHostContext } from "./host-context.ts";
import { createSessionIo } from "../../application/session-io.ts";
import type { SessionIo } from "../../application/session-io.ts";
import type { ServiceLocator } from "../../../commands/.orkeon/orkeon-cli.d.ts";
import { AgentBuilder, InvalidScript, Llm as HostLlm, Rag, Tools, inputs } from "../globals.ts";
import { agentFactories, declaredRoute, profiledAgent } from "./llm-profile.ts";
import { createReasoningReader } from "./reasoning.ts";
import { actRoute, routeRun } from "../../application/agents/route-agent.ts";
import { contextPruning } from "../../application/compaction/prune-context.ts";
import { prunedLlm } from "../../application/compaction/pruned-llm.ts";
import type { ActProfiles, ActRoute, RouteRun } from "../../application/agents/route-agent.ts";
import { actProfilesOf, spawnedActProfilesOf, spawnedAgentInput } from "../../domain/llm-profile.ts";
import type { SpawnedAgentKind } from "../../domain/llm-profile.ts";
import type { AgentFactories } from "./llm-profile.ts";
import { createAnchorIndex, createCodeIndex, createCostIndex } from "./code-index.ts";
import { createFiles } from "./files.ts";
import { createChooser } from "./chooser.ts";
import type { PromptConsole } from "./chooser.ts";
import { createHumanInput } from "./human-input.ts";
import { createMemoryStore } from "./memory-store.ts";
import { createProgress } from "./progress.ts";
import { createSessionHistory } from "./session-history.ts";
import { createSessionStore } from "./session-store.ts";
import { createShell } from "./shell.ts";
import { createShellJobs } from "./shell-jobs.ts";
import { createTelemetry } from "./telemetry.ts";
import { createGitHubPullRequests } from "./github-pull-requests.ts";
import { createPullRequestOpener } from "../../application/git/open-pull-request.ts";
import type { PullRequestPolicy } from "../../application/git/open-pull-request.ts";
import type { PullRequestOpener } from "../../application/git/commit-files.ts";
import { createToolCalls, createToolCatalogue } from "./tool-catalogue.ts";
import { createDecisionModel } from "./decision-model.ts";
import { createLlmProfilePicker, createServicesProfilePicker } from "./profile-picker.ts";
import type { MemoryToolPorts } from "./memory-tools.ts";
import { createSharedMemory } from "./shared-memory.ts";

/** The system clock: the one place the time is read, handed to the application as its Clock port. */
export const orkeonClock = (): Clock => () => new Date();

// This run's host context (the layout of /user-config/launch.json, the paths.deny and paths.allow lists): read once,
// at the first act or operation that needs it, over the global tools and a layout-less Files adapter (the file sits at
// its virtual path, whatever the host). Bound here, in the module every entry point loads, so that llm.ts and the
// adapters below find it; loaded alone in a test, they read the identity (orkeon/host-context.ts).
bindHostContext(() => readHostContext(
  createFiles(Tools), createConfigStore({ files: createFiles(Tools), session: createSessionStore(Tools) }),
));
export { orkeonHostContext };

export const orkeonShell = (tools: OrkeonTools = Tools, root?: string): Shell => createShell(tools, root, orkeonHostContext);
export const orkeonShellJobs = (tools: OrkeonTools = Tools, root?: string): ShellJobs => createShellJobs(tools, root, orkeonHostContext);
export const orkeonFiles = (tools: OrkeonTools = Tools, root?: string): Files => createFiles(tools, root, orkeonHostContext);
export const orkeonProgress = (tools: OrkeonTools = Tools): Progress => createProgress(tools);
export const orkeonTelemetry = (tools: OrkeonTools = Tools): Telemetry => createTelemetry(tools);
export const orkeonMemoryStore = (tools: OrkeonTools = Tools): MemoryStore => createMemoryStore(tools);
export const orkeonCodeIndex = (tools: OrkeonTools = Tools): CodeIndex => createCodeIndex(tools);
export const orkeonAnchorIndex = (tools: OrkeonTools = Tools): AnchorIndex => createAnchorIndex(tools);
export const orkeonCostIndex = (tools: OrkeonTools = Tools): CostIndex => createCostIndex(tools);
/** The shared memory's RAG index: the `rag` namespace, else the rag tools. */
export const orkeonSharedMemory = (tools: OrkeonTools = Tools): SharedMemory => createSharedMemory(Rag, tools);
/** What memory_recall and memory_push call, built when the model calls one. */
export const orkeonMemoryToolPorts = (tools: OrkeonTools = Tools, root?: string): MemoryToolPorts => ({
  files: orkeonFiles(tools, root), shell: orkeonShell(tools, root), config: orkeonConfigStore(tools, root),
  memory: orkeonSharedMemory(tools), clock: orkeonClock(),
});
/** human_input: a question to the person at the terminal, never answered on their behalf. */
export const orkeonHumanInput = (tools: OrkeonTools = Tools): HumanInput => createHumanInput(tools);

/** The console's choice panel: built in a handler, from the `ctx` it receives. */
export const orkeonChooser = (ctx: PromptConsole): Chooser => createChooser(ctx);
/** The pull request opened with the github tool, under the session's mode and rules (W0-C). */
export const orkeonPullRequestOpener = (policy: PullRequestPolicy, tools: OrkeonTools = Tools): PullRequestOpener =>
  createPullRequestOpener({ shell: orkeonShell(tools), github: createGitHubPullRequests(tools) }, policy);
/** The registered tools: built in a handler, from the `ctx.services` it receives. */
export const orkeonToolCatalogue = (services: Pick<ServiceLocator, "get">): ToolCatalogue =>
  createToolCatalogue(Tools, services);

/** The calls alone, by registered name: for a crew, which gets no `tools` service. */
export const orkeonToolCalls = (tools: OrkeonTools = Tools): Pick<ToolCatalogue, "call" | "callText"> =>
  createToolCalls(tools);
/** The host's decision model, when its settings configure one: absent, every question is left unanswered. */
export const orkeonDecisionModel = (tools: OrkeonTools = Tools): DecisionModel => createDecisionModel(tools);
const orkeonSessionStore = (tools: OrkeonTools = Tools): SessionStore => createSessionStore(tools);
/** The saved sessions of this project: the history, and the ones /resume left in this REPL. */
export const orkeonSessionHistory = (tools: OrkeonTools = Tools): SessionHistory => createSessionHistory(orkeonFiles(tools));
/** What routing a crew's launch reads besides the settings and the log (shared/application/agents/route-agent.ts):
 *  the runtime's pick among the command's `services` (the handler's `ctx.services`, read at each pick). */
export const orkeonRouting = (services: ServiceLocator, tools: OrkeonTools = Tools) => ({
  decision: orkeonDecisionModel(tools), picker: createServicesProfilePicker(services), files: orkeonFiles(tools),
  session: orkeonSessionStore(tools),
});

/** The /config store: the settings file, overridden by the session bag. */
export const orkeonConfigStore = (tools: OrkeonTools = Tools, root?: string): ConfigStore =>
  createConfigStore({ files: orkeonFiles(tools, root), session: orkeonSessionStore(tools) });

/** The session's buffer, state and budget, and its permission mode. */
export const orkeonSessionIo = (tools: OrkeonTools = Tools): SessionIo =>
  createSessionIo({ store: orkeonSessionStore(tools), config: orkeonConfigStore(tools) });

/** The compaction pipeline's ports, for /compact and the main loop's automatic compaction alike: the running
 *  agent's model and log, and step 0 writing the state file of the dev batch in progress. */
export const orkeonCompactionDeps = (
  ctx: { llm: Llm; log: Logger },
  ports: {
    session: SessionStore; files: Files; memory: MemoryStore; progress: Progress; shell: Shell;
    config: Pick<ConfigStore, "readValue">;
  },
  clock: Clock,
): CompactDeps => {
  const { session, files, memory, progress, shell, config } = ports;
  return {
    progress, session, files, memory, llm: ctx.llm, log: ctx.log, clock,
    workflow: (trigger) => writeWorkflowState({ session, files, shell, config, clock }, trigger),
  };
};

/** What the host's models take for reasoning, and what becomes of an effort asked (orkeon/reasoning.ts). */
export const orkeonReasoning = (): ReasoningReader => createReasoningReader(HostLlm);

/** The runtime's agent factories: `agentBuilder`, `llm.profile`, absent where the host declares no `llm`, and its
 *  refusals, instances of `InvalidScriptError` (Orkeon #366). */
export const orkeonAgentFactories = (): AgentFactories => agentFactories(AgentBuilder, HostLlm, InvalidScript);

/** An agent builder on the profile the crew input names (`llmProfile`, the session's `llm.profile`), else the plain
 *  one: where every composition root starts an agent (orkeon/llm-profile.ts). */
export const orkeonAgent = (): any => profiledAgent(inputs(), orkeonAgentFactories());

/** An agent builder for an agent of `kind` the main turn spawns (its explorer): on the profile `agents.<kind>.profile`
 *  names, else `agents.profile` (`agentKindProfiles`, `agentsLlmProfile` of the input), else on the turn's own, as
 *  orkeonAgent. */
export const orkeonSpawnedAgent = (kind: SpawnedAgentKind): any =>
  profiledAgent(spawnedAgentInput(inputs(), kind), orkeonAgentFactories());

/** The route of a crew's sub-agent acts (a reviewer's, the auditor's): the runtime's pick (`ctx.llm.pick`) under the
 *  session's profile, an act moved only off the crew's own profile and only to a profile the host declares. `ctx` is
 *  the body's (its `llm` and `log`); `tools` and `root` the body's too when it runs under a working root of its own;
 *  `run` the crew run's, when it builds more than one route (route-agent.ts actRoute). */
export const orkeonActRoute = (
  ctx: { llm: Partial<Pick<LlmFacade, "pick">>; log: Pick<Logger, "info" | "warn"> }, tools: OrkeonTools = Tools, root?: string,
  run: RouteRun = routeRun(),
): ActRoute => actRouteBetween(ctx, tools, root, actProfilesOf(inputs()), run);

/** orkeonActRoute between the profiles given. */
const actRouteBetween = (
  ctx: { llm: Partial<Pick<LlmFacade, "pick">>; log: Pick<Logger, "info" | "warn"> }, tools: OrkeonTools, root: string | undefined,
  profiles: ActProfiles, run: RouteRun,
): ActRoute => declaredRoute(
  actRoute(
    {
      decision: orkeonDecisionModel(tools), picker: createLlmProfilePicker(ctx.llm), files: orkeonFiles(tools, root),
      session: orkeonSessionStore(tools), config: orkeonConfigStore(tools, root), log: ctx.log,
    },
    profiles,
    run,
  ),
  orkeonAgentFactories(),
);

/** The route of the act of an agent of `kind` the main turn spawns (its explorer): orkeonActRoute between the
 *  profiles such an agent is built on (`agents.<kind>.profile`, else `agents.profile`, else the turn's own), so the
 *  pick never answers a rung above it; `run` the one the agents of one crew run share. */
export const orkeonSpawnedActRoute = (
  ctx: { llm: Partial<Pick<LlmFacade, "pick">>; log: Pick<Logger, "info" | "warn"> }, run: RouteRun, kind: SpawnedAgentKind,
): ActRoute => actRouteBetween(ctx, Tools, undefined, spawnedActProfilesOf(inputs(), kind), run);

/** `llm` with the pruning of its acts' tool loops (`compaction.prune`, shared/application/compaction/pruned-llm.ts):
 *  the acts of the dev crews' sub-agents and roles. `log`, `tools` and `root` are the body's, as for orkeonActRoute.
 *  With the setting off or no decision model on the host, the acts leave as they came. */
export const orkeonPrunedLlm = (llm: Llm, log: Pick<Logger, "info" | "warn">, tools: OrkeonTools = Tools, root?: string): Llm =>
  prunedLlm(llm, () => contextPruning({ config: orkeonConfigStore(tools, root), decision: orkeonDecisionModel(tools), log }));
