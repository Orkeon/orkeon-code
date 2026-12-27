// @orkeon-script 1.0
/// <reference path="../.orkeon/orkeon.d.ts" />
//
// Interactive coding-agent loop (main-loop) — exp 07 SPEC §3. Composition root.
// The agent's `.body()` IS the loop: one turn of application/run-main-loop, whose
// act() call runs the LLM ⇄ tool-calling cycle over the agent's tool catalogue,
// under an autonomous execution budget.
//
// Triggered by:  /assistant "<demande>", /summary, /transcribe --then, /voice send|--go
//                →  script-host.runCrewAsync("main-loop", { prompt, permissionMode, ... })
// Input (globalThis.inputs): { prompt: string, permissionMode?: "default"|"acceptEdits"|"bypassPermissions"|"plan"|"dontAsk",
//                              permissionModeVia?: string, permissionRules?: string[], extraTools?: string[],
//                              prelude?: { tool, args, label, as? }, epilogue?: { tool, args, textArg, label },
//                              sessionStart?: { script, lines }, closingLine?: string,
//                              effort?: "low"|"medium"|"high"|"xhigh"|"max" }
// sessionStart is what the session's start script printed (first turn only): the
// turn-start chain stores it as a [turn-context] message before the request. The stop
// chain sends a blank answer back once, and one without a line starting with
// closingLine when the launching command names one (domain/turn-chains).
// effort sets the level of this turn over the session's /effort (the iterations and the
// provider's thinking); a value that names no level is ignored, and nothing is stored.
// The launching command resolves the mode (the session's when the request names
// none) and the extra tools the host registers: without a mode the turn runs in
// `default`. A prelude is its tool call before the turn (the transcription of
// /transcribe --then, the dictation of /voice --go), an epilogue its call after
// it, with the answer (voice.reply: speak). Both run within the turn's wallTime.
//
// Permissions: the TOOL CATALOGUE is what the mode offers the model
// (shared/domain/agent-policy), the extra tools of the classes it grants
// included, less the tools a deny rule covers whole; `plan` and `dontAsk` offer
// no mutating tool. The host's permission gate checks every call the model
// makes (act) against the session's rules, then the mode, and asks the operator
// when the mode says so ([y] once / [s] session / [n] no). The shared memory's
// tools are Orkeon Code's own (memory-tools.ts): memory_recall in every mode,
// memory_push (a candidate file, never an entry) where the mode edits.

import { CrewBuilder, publishCrew, inputs, ToolBuilder } from "../../shared/infrastructure/globals.ts";
import {
  orkeonActRoute,
  orkeonAgent,
  orkeonSpawnedActRoute,
  orkeonSpawnedAgent,
  orkeonClock,
  orkeonCompactionDeps,
  orkeonConfigStore,
  orkeonFiles,
  orkeonHostContext,
  orkeonMemoryStore,
  orkeonMemoryToolPorts,
  orkeonDecisionModel,
  orkeonProgress,
  orkeonSessionIo,
  orkeonShell,
  orkeonTelemetry,
  orkeonToolCalls,
} from "../../shared/infrastructure/orkeon/wiring.ts";
import { memoryTools } from "../../shared/infrastructure/orkeon/memory-tools.ts";
import { exploreParallelDeps, exploreParallelSlot, exploreParallelTools, verifyClaimsTools } from "../../shared/infrastructure/orkeon/explore-parallel-tool.ts";
import { createCrewMemory } from "../../shared/infrastructure/orkeon/crew-memory.ts";
import { agentLlm } from "../../shared/infrastructure/orkeon/llm.ts";
import { createToolTrace, tracedCallbacks } from "../../shared/application/dev/tool-trace-recorder.ts";
import { memoryDirOf } from "../../shared/application/shared-memory/memory-settings.ts";
import { createRunState } from "../../shared/infrastructure/orkeon/run-state.ts";
import { compactSession } from "../../shared/application/compaction/compact-session.ts";
import { loadCatalogue, runMainLoop } from "./application/run-main-loop.ts";
import { contextPruning } from "../../shared/application/compaction/prune-context.ts";
import { suggestSkills } from "../../shared/application/skills/suggest-skills.ts";
import { CODER_GOAL, CODER_ROLE } from "./application/prompts.ts";
import { liveIssuedKey, takeIssuedKey } from "../../shared/infrastructure/orkeon/child-agents.ts";
import { runExplorerChild } from "./application/run-explorer.ts";
import { runVerifierChild } from "./application/run-verifier.ts";
import { EXPLORER_SLOTS, MAIN_LOOP_CONCURRENCY } from "./domain/explore-parallel.ts";
import { runWriter } from "./application/run-writer.ts";
import { childCallbacks, turnCallbacks } from "./application/child-callbacks.ts";
import { VERIFIER_SLOTS } from "./domain/verify-claims.ts";
import { VERIFIER_CHARTER } from "./domain/verifier-charter.ts";
import { routeRun, turnRoute } from "../../shared/application/agents/route-agent.ts";
import type { RouteRun } from "../../shared/application/agents/route-agent.ts";
import { MAIN_LOOP_BUDGET } from "./domain/turn-budget.ts";
import { EXPLORER_CHARTER } from "./domain/explorer-charter.ts";
import { WRITER_CHARTER } from "./domain/writer-charter.ts";
import { charterCatalogue } from "../../shared/domain/agents/charter.ts";
import type { Charter } from "../../shared/domain/agents/charter.ts";
import type { ChildBodyDeps } from "./application/child-act.ts";
import { BREAKER_RUN_FIELD, turnCompaction } from "./application/auto-compact.ts";

// The tool catalogue is decided at load time (module scope is synchronous), from
// the inputs alone: see loadCatalogue.
const loaded = loadCatalogue(inputs());

const clock = orkeonClock();
const progress = orkeonProgress();
const ports = {
  shell: orkeonShell(), session: orkeonSessionIo(), files: orkeonFiles(), telemetry: orkeonTelemetry(),
  memory: orkeonMemoryStore(), tools: orkeonToolCalls(), config: orkeonConfigStore(),
};

/** The callbacks of a child act of the turn (child-callbacks.ts): the session's rules and the path lists read through
 *  every key spelling, the writer's target when it is the writer's act. */
const childGuard = (writerTarget?: string) => childCallbacks(memoryDirOf(ports.config), loaded.rules, writerTarget);

/** A read-only child (`.readOnly()`, Orkeon #500: its acts held to plan, its calls to reads, and a spawn of it a read,
 *  so plan reaches it) of `kind` under `name`: the agent itself, or a slot of its fan-out tool, added to the crew by
 *  the coder's turn: the runtime runs an agent the crew holds, never the coder inside itself. Each spawn runs its body
 *  on its own `ctx`, and every route it builds shares `routes`, the crew run's: a misread ladder or a refused level is
 *  said once for all the children of the run. An input of the fan-out leaves its outcome in the crew's memory and
 *  answers a short line (child-act.ts runChildBody). */
const readOnlyChild = (
  routes: RouteRun, name: string, kind: "explorer" | "verifier", charter: Charter,
  body: (input: unknown, deps: ChildBodyDeps) => Promise<string>,
) => orkeonSpawnedAgent(kind)
  .name(name)
  .role(charter.role)
  .goal(charter.goal)
  .tools(charterCatalogue(charter))
  .maxIterations(charter.maxIterations)
  .readOnly()
  .body(async (input: unknown, ctx: any) => await body(input, {
    llm: agentLlm(ctx, childGuard()), log: ctx.log, route: orkeonSpawnedActRoute(ctx, routes, kind), memory: createCrewMemory(ctx),
    slot: name !== charter.name, issued: takeIssuedKey, live: liveIssuedKey,
    cancelled: () => ctx.signal?.IsCancellationRequested === true,
  }));

/** The explorer `spawn_agent` reaches by name (docs/turn.md, "The explorer"), and each slot of explore_parallel. */
const explorer = (routes: RouteRun, name: string) => readOnlyChild(routes, name, "explorer", EXPLORER_CHARTER, runExplorerChild);

/** The verifier `spawn_agent` reaches by name (docs/turn.md, "The verifier"), and each slot of verify_claims. */
const verifier = (routes: RouteRun, name: string) => readOnlyChild(routes, name, "verifier", VERIFIER_CHARTER, runVerifierChild);

/** The writer `spawn_agent` reaches by name where the mode edits (docs/turn.md, "The writer"), added by the coder's
 *  turn when writerReachable says a spawn gets through. Not read-only: it writes its brief's target, and its act's
 *  callback refuses every other write (childGuard). */
const writer = (routes: RouteRun) => orkeonSpawnedAgent("writer")
  .name(WRITER_CHARTER.name)
  .role(WRITER_CHARTER.role)
  .goal(WRITER_CHARTER.goal)
  .tools(charterCatalogue(WRITER_CHARTER))
  .maxIterations(WRITER_CHARTER.maxIterations)
  .body(async (input: unknown, ctx: any) => await runWriter(input, {
    llmFor: (target: string) => agentLlm(ctx, childGuard(target)),
    log: ctx.log, host: orkeonHostContext, route: orkeonSpawnedActRoute(ctx, routes, "writer"),
  }));

/** What explore_parallel and verify_claims call, bound by the coder's body for its run: the runtime hands a script tool no context. */
const exploreSlot = exploreParallelSlot();

const coder = orkeonAgent()
  .name("coder")
  .role(CODER_ROLE)
  .goal(CODER_GOAL)
  .tools(loaded.catalogue.tools)
  // The shared memory's tools the mode offers (memory_recall always, memory_push where it edits), attached, not named.
  // explore_parallel where the turn offers it (a spawn reaches the explorer): its explorers run at once, one per slot.
  .withAutonomousTools([
    ...memoryTools(ToolBuilder, orkeonMemoryToolPorts, loaded.mode, loaded.scriptTools),
    ...exploreParallelTools(ToolBuilder, exploreSlot, loaded.scriptTools),
    // verify_claims where the turn offers it (a spawn reaches the verifier): its verifiers run at once, one per slot.
    ...verifyClaimsTools(ToolBuilder, exploreSlot, loaded.scriptTools),
  ])
  .maxIterations(40)
  .withState(() => ({ permissionMode: loaded.mode, [BREAKER_RUN_FIELD]: 0 }))
  .body(async (_input: any, ctx: any) => {
    // The shared memory's guard on every call: what the host's gate cannot read (an edit_batch's operations, a
    // path in another case, a shell cd into the folder) is refused here (shared-memory/layout memoryWriteRefusal).
    // Each result is recorded on the way (tool-trace-recorder): the turn stores its calls as a [tools] message.
    // The explorer spawn_agent reaches, and its slots explore_parallel runs one brief each on: the runtime runs the
    // instances of one agent one at a time, so a slot is an agent of its own, built alike.
    // Each is added only where a spawn reaches it under the session's rules, as the writer is: an agent a rule denies
    // is not in the crew, whatever key spelling a spawn_agent call tries.
    const routes = routeRun();
    if (loaded.explorer) for (const name of [EXPLORER_CHARTER.name, ...EXPLORER_SLOTS]) if (!ctx.crew.has(name)) ctx.spawn(explorer(routes, name));
    if (loaded.writer && !ctx.crew.has(WRITER_CHARTER.name)) ctx.spawn(writer(routes));
    if (loaded.verifier) for (const name of [VERIFIER_CHARTER.name, ...VERIFIER_SLOTS]) if (!ctx.crew.has(name)) ctx.spawn(verifier(routes, name));
    const trace = createToolTrace();
    // The session's rules too: a call whose keys the host's gate would read otherwise than the tool is refused.
    // A spawn_agent naming a slot of explore_parallel or verify_claims is refused before it costs a spawn.
    const llm = agentLlm(ctx, tracedCallbacks(turnCallbacks(memoryDirOf(ports.config), loaded.rules, loaded.explorer), trace));
    const log = ctx.log;
    // The spawns the turn starts from here on, spawn_agent's, explore_parallel's and verify_claims', count toward
    // the room of both tools.
    // What comes back from them is judged by the decision model where the session says so (ADR 0052).
    const judge = { config: ports.config, decision: orkeonDecisionModel(), request: String(inputs().prompt ?? "") };
    const release = exploreSlot.bind(exploreParallelDeps(ctx, crew, loaded.rules, judge));
    try {
      return await runMainLoop(inputs(), loaded, {
        ...ports,
        llm,
        log,
        trace,
        run: createRunState(ctx),
        clock,
        host: orkeonHostContext,
        suggest: (request, attached) => suggestSkills({ config: ports.config, decision: orkeonDecisionModel(), files: ports.files, session: ports.session, log }, request, attached),
        prune: () => contextPruning({ config: ports.config, decision: orkeonDecisionModel(), log }),
        // The turn's own act, routed as its spawned agents' are where the session says so (route.turn).
        route: turnRoute(ports.config, orkeonActRoute(ctx, undefined, undefined, routes), log),
        compact: turnCompaction(ports.config, (trigger) => compactSession(
          { force: false, trigger },
          orkeonCompactionDeps({ llm, log }, { ...ports, progress }, clock),
        )),
      });
    } finally {
      release();
    }
  })
  .build();

const crew = CrewBuilder()
  .name("main-loop")
  .process("autonomous")
  .budget(MAIN_LOOP_BUDGET)
  // A permit per slot of the explorer, and one for the turn waiting on its fan-out.
  .concurrency(MAIN_LOOP_CONCURRENCY)
  .withAgent(coder)
  .build();

publishCrew(crew);
