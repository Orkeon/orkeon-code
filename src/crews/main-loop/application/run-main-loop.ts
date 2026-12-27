// MainLoop use case — one turn of the interactive loop: run in the mode the
// launching command resolved, keep the session buffer, compact around the turn,
// assemble the prompt (F4) and run the autonomous act() call. The turn's messages are
// built by ./prompts, the breaker by ./auto-compact; every dependency comes
// in through the ports.

import type { ContextPruning } from "../../../shared/application/compaction/prune-context.ts";
import { NOT_MOVED, actRouted } from "../../../shared/application/agents/route-agent.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import { MAIN_TURN_ROUTE_NAME } from "../../../shared/domain/agents/model-route.ts";
import {
  EXPLORE_PARALLEL_TOOL, MEMORY_TOOLS, VERIFY_CLAIMS_TOOL, catalogueFor, parseStoredRule, resolvePermissionMode, scriptToolsFor,
} from "../../../shared/domain/agent-policy/permission.ts";
import { explorerReachable } from "../domain/explorer-charter.ts";
import { writerReachable } from "../domain/writer-charter.ts";
import { verifierReachable } from "../domain/verifier-charter.ts";
import type { CatalogueDecision, ExtraTool, PermissionRule, ToolFamilies } from "../../../shared/domain/agent-policy/permission.ts";
import { parseExtraTools } from "../../../shared/domain/agent-policy/extra-tools.ts";
import {
  DEFAULT_BEHAVIOR_FLAGS, describeActiveFlags, maxIterationsFor, withEffortInput, withRoutedEffort,
} from "../../../shared/domain/agent-policy/behavior-flags.ts";
import type { BehaviorFlags } from "../../../shared/domain/agent-policy/behavior-flags.ts";
import type { Llm, Logger, ToolCatalogue } from "../../../shared/application/ports.ts";
import {
  applyPrelude, epilogueArgs, errorText, parseEpilogue, parsePrelude, toolFailure,
} from "../../../shared/domain/prelude.ts";
import type { PreludeCall } from "../../../shared/domain/prelude.ts";
import { budgetExhaustedAnswerOf, decisionBlockOf, decisionBlockText, iterationsExhaustedOf } from "../../../shared/domain/llm-failure.ts";
import type { SessionIo } from "../../../shared/application/session-io.ts";
import { stateSnapshot } from "../../../shared/application/state-snapshot.ts";
import {
  AUTOCOMPACT_BREAKER_STATE_KEY, EFFORT_STATE_KEY, FAST_MODE_STATE_KEY, HOOKS_STATE_KEY, MODEL_PREFERENCE_STATE_KEY,
  OUTPUT_STYLE_STATE_KEY, PASSES_STATE_KEY, PROACTIVE_STATE_KEY, SKILLS_STATE_KEY,
} from "../../../shared/domain/session-keys.ts";
import type { ToolTrace } from "../../../shared/application/dev/tool-trace-recorder.ts";
import type { HostSource } from "../../../shared/application/host-context.ts";
import { IDENTITY_HOST } from "../../../shared/domain/host-layout.ts";
import { textToVirtual } from "../../../shared/domain/host-paths.ts";
import { readBehaviorFlags } from "./context-gather.ts";
import { autoCompactGuarded } from "./auto-compact.ts";
import type { AutoCompactDeps } from "./auto-compact.ts";
import { buildTurnPrompt } from "./turn-context.ts";
import {
  actEffort, actHostEffort, inputFlagsLine, sessionFlagsLine, BUDGET_EXHAUSTED_LINE, budgetRanOut, turnsRanOut, effortNotSent, effortSentAs, gateOffWarning, MODE_ORIGIN_BUILT_IN, modelOverrideIgnored, NO_PROMPT,
  nothingToSend, preludeRunning, rulesRemoved, ruleWithoutEffect, stopCheckRetryFailed, stopCheckSendsBack,
} from "./messages.ts";
import type { TurnContextDeps, TurnPrompt } from "./turn-context.ts";
import {
  STOP_GUARDS, TURN_START_GUARDS, buildStopRetryPrompt, buildTurnContextMessage, readClosingLine, refusedTurnText,
  runChain,
} from "../domain/turn-chains.ts";
import type { Guard, StopFacts, TurnStartFacts } from "../domain/turn-chains.ts";
import { readStartOutput } from "../../../shared/domain/session-start.ts";
import { llmProfileOf } from "../../../shared/domain/llm-profile.ts";
import type { EffortReport } from "../../../shared/domain/agent-policy/reasoning.ts";

/** The crew's input, as launchMainLoop (/assistant, /summary, /transcribe --then, /voice send and --go) passes it. */
export interface MainLoopInputs {
  prompt?: unknown;
  /** The mode of the turn, resolved by the launching command: the request's
   *  `mode:` prefix, else the session's. Absent, the turn runs in `default`. */
  permissionMode?: unknown;
  /** Where a mode the request did not name came from ("session default via /mode"). */
  permissionModeVia?: unknown;
  /** The session's rules ("deny file_write"), threaded by launchMainLoop, which
   *  has handed them to the host gate already. */
  permissionRules?: unknown[];
  /** The extra tools the host registers ("search_issues:write"), filtered by launchMainLoop. */
  extraTools?: unknown[];
  /** `true` when the host's `chat_accounts` lists one account at least (launchMainLoop): the chat family joins the
   *  catalogue. Anything else, the turn has no chat tool. */
  chatTools?: unknown;
  /** The session's `llm.profile`, as launchCrew hands it: every agent of the crew runs on it, and the
   *  /model override is not sent under it (the profile names the model). */
  llmProfile?: unknown;
  /** The session's `agents.profile`, as launchMainLoop hands it: the explorer the turn spawns is built on it
   *  (the crew's entry point); absent, the explorer runs on the turn's own profile. */
  agentsLlmProfile?: unknown;
  /** The session's `agents.<kind>.profile`, by kind, as launchMainLoop hands it: the spawned agents of a kind are
   *  built on theirs over `agentsLlmProfile` (the crew's entry point). */
  agentKindProfiles?: unknown;
  /** The effort of this turn (`low`…`max`), over the session's `/effort`: a headless run has no session to store one.
   *  A value that names no level is ignored. */
  effort?: unknown;
  /** A tool call the launching command asks for before the turn ({ tool, args, label, as? }):
   *  /transcribe --then hands over the transcription this way, its result following the
   *  request under its label in the message the model reads and the session keeps;
   *  /voice --go its dictation, which is the request itself (`as: "request"`). */
  prelude?: unknown;
  /** A tool call the launching command asks for after the turn, with the answer
   *  ({ tool, args, textArg, label }): voice.reply reads the answer aloud this way.
   *  A failure is a warning; the turn and its answer stand. */
  epilogue?: unknown;
  /** What the session's start script printed ({ script, lines }), on the first free-text
   *  turn of a session only: /assistant takes it off the runtime's raw input. */
  sessionStart?: unknown;
  /** The text a line of the answer must start with: an answer without it goes back once. */
  closingLine?: unknown;
  /** `true` when the launching command asks the user to approve the plan once a plan turn ends (/assistant on a
   *  console with panels): the permission note says so. Anything else, the note promises no approval. */
  planApproval?: unknown;
}

/** The tool catalogue the agent is built with, the mode it was built for, and the
 *  extra tools it was built with. */
export interface LoadedCatalogue {
  mode: string;
  extras: ExtraTool[];
  /** The families declared to the host (the chat family when an account is): the header follows the catalogue.
   *  Absent, none. */
  families?: ToolFamilies;
  catalogue: CatalogueDecision;
  /** Orkeon Code's own tools the mode offers under the rules (the shared memory's), attached by name. */
  scriptTools: string[];
  /** The session's rules, as read: the header names the explorer only when they let a spawn reach it. */
  rules: PermissionRule[];
  /** A spawn reaches the explorer (explorerReachable of the rules): the crew holds it and its slots, the header names it. */
  explorer: boolean;
  /** A spawn reaches the writer (writerReachable of the mode and the rules): the crew holds it and the header names it. */
  writer: boolean;
  /** A spawn reaches the verifier (verifierReachable of the rules): the crew holds it and its slots, the header names it. */
  verifier: boolean;
}

/**
 * The catalogue, decided at load time — module scope is synchronous — from the
 * inputs alone: the launching command resolved the mode (the session's too) and
 * the extra tools before the crew loads, so the catalogue, the act call and the
 * host gate all run in the same mode. Launched without a mode (orkeon-code run),
 * the turn runs in `default`. That run is headless: no operator to ask and no
 * session rules, so a gate turned on (the example settings do) REFUSES each call
 * the mode would ask about — every write, every command, every network read — and
 * the model reads `DENIED: …`. A `permissionMode` input lets them run
 * (`--inputs '{"prompt":"…","permissionMode":"bypassPermissions"}'`).
 *
 * The rules are the host gate's to enforce (launchMainLoop handed them over);
 * the catalogue only drops the tools a deny rule covers whole, so the model is
 * not offered a tool whose every call would be refused.
 */
export function loadCatalogue(input: MainLoopInputs): LoadedCatalogue {
  const mode = resolvePermissionMode(input.permissionMode);
  const extras = parseExtraTools(input.extraTools ?? []).tools;
  const extraNames = extras.map((t) => t.name);
  const rules = (input.permissionRules ?? [])
    .map((raw) => parseStoredRule(raw, extraNames))
    .filter((r): r is NonNullable<typeof r> => r !== null);
  const families: ToolFamilies = { chat: input.chatTools === true };
  const explorer = explorerReachable(rules);
  const verifier = verifierReachable(rules);
  return {
    mode, extras, families, catalogue: catalogueFor(mode, rules, extras, families),
    // explore_parallel runs explorers: offered where a spawn reaches the explorer, as the header names it there;
    // verify_claims runs verifiers, offered where a spawn reaches the verifier.
    scriptTools: scriptToolsFor(mode, [
      ...MEMORY_TOOLS,
      ...(explorer ? [EXPLORE_PARALLEL_TOOL] : []),
      ...(verifier ? [VERIFY_CLAIMS_TOOL] : []),
    ], rules), rules,
    explorer, writer: writerReachable(mode, rules), verifier,
  };
}

/** Where the mode of the turn came from, when the request did not name it. */
function modeOrigin(input: MainLoopInputs): string | null {
  if (typeof input.permissionModeVia === "string" && input.permissionModeVia.length > 0) return input.permissionModeVia;
  return input.permissionMode == null ? MODE_ORIGIN_BUILT_IN : null;
}

/** Append one turn to the session buffer (best-effort — continuity across runs).
 *  Stores the RAW prompt, never the assembled one: the buffer is the conversation
 *  thread — embedding assembled prompts would re-nest quadratically and break the
 *  byte-stable cache prefix. */
export async function appendTurn(session: Pick<SessionIo, "appendMessage">, role: string, content: string): Promise<void> {
  try {
    await session.appendMessage(role, content);
  } catch { /* session buffer optional */ }
}

/** What the provider receives when it is not the level asked (Orkeon #360); empty when it is, or unknown. */
function sentOf(report: EffortReport | null): string {
  if (report === null || report.notice === null || report.notice === "unchecked") return "";
  return report.sent === null ? effortNotSent(report.model) : effortSentAs(report.sent, report.model);
}

/**
 * Run the autonomous tool-use loop and return its text output.
 *
 * `permissionMode` is consumed by the host's per-tool-call gate, which reads the
 * session's rules first and asks the operator when the mode says so. `maxIterations` and, when /effort stored a level,
 * the provider's `effort` come from `/effort` (B-9, A-3), or from the turn's `effort` input over it, and the optional
 * model from `/model` (B-10) — the latter PATCHES the provider's own
 * configuration, so the boot credentials and endpoint are preserved and only the
 * model name changes for this call.
 */
export async function runAct(
  deps: { llm: Pick<Llm, "act" | "effortSent">; log: Logger },
  turn: TurnPrompt,
  mode: string,
  flags: BehaviorFlags = DEFAULT_BEHAVIOR_FLAGS,
  pruning: ContextPruning = {},
  profile: string | null = null,
): Promise<string> {
  const active = describeActiveFlags(flags);
  // Anything off-default is announced: a turn that stops after 10 iterations, or
  // answers from a different model, must not read as the model being erratic.
  if (active) deps.log.info(flags.effortFromInput === true ? inputFlagsLine(active) : sessionFlagsLine(active));
  const maxIterations = maxIterationsFor(flags.effort);
  // A level /effort stored reaches the provider (A-3); the line says what this act was given.
  // Judged on the agent's own provider and model (its profile included), the /model override over them. With no
  // level stored, the host's own `Llm:Thinking:Effort` still goes out: the line says so when the runtime reports one.
  const report = deps.llm.effortSent({ effort: flags.thinking ?? undefined, model: flags.model, ...(profile === null ? {} : { profile }) });
  if (flags.thinking !== null) deps.log.info(actEffort(flags.thinking, maxIterations, sentOf(report)));
  else if (report !== null) deps.log.info(actHostEffort(report.asked, maxIterations, sentOf(report)));

  return await deps.llm.act(turn.request, {
    maxIterations,
    ...(flags.thinking === null ? {} : { effort: flags.thinking }),
    permissionMode: mode,
    // The static header rides as a REAL system message (ActOptions.system):
    // identity and tool policy outrank user text and tool results, and the
    // provider's native system handling (Anthropic top-level `system`,
    // cache_control) finally applies.
    system: turn.system,
    // The volatile blocks ride as a user message of their own before the request
    // (ActOptions.context, Orkeon #276): a decision guard judges the request alone.
    context: turn.context,
    model: flags.model,
    // The profile the routing moved this turn's act to, when the session turned it on (route.turn).
    ...(profile === null ? {} : { profile }),
    // The pruning of the loop's stale tool results, when the session turned it on (compaction.prune).
    ...pruning,
  });
}

/** The ports one turn runs on. */
export interface MainLoopDeps extends TurnContextDeps, Omit<AutoCompactDeps, "session"> {
  session: SessionIo;
  llm: Pick<Llm, "act" | "effortSent" | "permissionGateEnabled">;
  /** The calls of a prelude and an epilogue, by the registered name the launching command found. */
  tools: Pick<ToolCatalogue, "callText">;
  /** The recorder of the act's tool calls (dev/tool-trace-recorder); absent, the turn stores no [tools] message. */
  trace?: Pick<ToolTrace, "take">;
  /** The guards of the two chains; absent, the built-in ones (domain/turn-chains). */
  chains?: { turnStart?: ReadonlyArray<Guard<TurnStartFacts>>; stop?: ReadonlyArray<Guard<StopFacts>> };
  /** This run's host context (shared/application/host-context): the request's disk spellings come back to the VFS
   *  before anything reads them; absent, the identity. */
  host?: HostSource;
  /** What the act carries to prune its loop's stale tool results (shared/application/compaction/prune-context),
   *  one binding per act; absent, nothing is pruned. */
  prune?: () => Promise<ContextPruning>;
  /** The route of the turn's own act to a cheaper profile and a thinking level (route-agent.ts turnRoute), asked once
   *  per turn; absent, the act runs on the turn's profile at the turn's level. */
  route?: ActRoute;
}

/** The request once the prelude's call answered (applyPrelude). */
async function withPreludeResult(request: string, prelude: PreludeCall, deps: Pick<MainLoopDeps, "tools" | "log">): Promise<string> {
  deps.log.info(preludeRunning(prelude.label, prelude.tool));
  const outcome = await deps.tools.callText(prelude.tool, prelude.args);
  if (!outcome.ok) throw toolFailure(prelude.tool, outcome.failure);
  return applyPrelude(request, prelude, outcome.text);
}

/** The epilogue the input names, with the answer; a failure is logged, never thrown. */
async function runEpilogue(value: unknown, answer: string, deps: Pick<MainLoopDeps, "tools" | "log">): Promise<void> {
  const epilogue = parseEpilogue(value);
  if (epilogue === null || answer.trim().length === 0) return;
  const outcome = await deps.tools.callText(epilogue.tool, epilogueArgs(epilogue, answer));
  if (outcome.ok) deps.log.info(`${epilogue.label}: ${outcome.text.trim() || epilogue.tool}`);
  else deps.log.warn(`${epilogue.label}: ${epilogue.tool} failed: ${outcome.failure}`);
}

/** The session state key remembering that the operator was told the gate is off. */
const GATE_WARNED_KEY = "gate.warned";

/** The line the operator reads ONCE per session when the host says its permission gate
 *  is off (Orkeon #128): every tool call of the turn runs unchecked, whatever the mode
 *  promises. Nothing in bypassPermissions, which promises nothing, nor on a host that
 *  cannot say. Shown above the answer, logged, never stored in the transcript. */
async function gateWarning(mode: string, deps: Pick<MainLoopDeps, "llm" | "session" | "log">): Promise<string | null> {
  if (mode === "bypassPermissions" || deps.llm.permissionGateEnabled() !== false) return null;
  if (await deps.session.readState(GATE_WARNED_KEY) !== null) return null;
  await deps.session.writeState(GATE_WARNED_KEY, "1");
  const text = gateOffWarning(mode);
  deps.log.warn(text);
  return text;
}

/** The answer of a turn, and whether the token budget cut it short. */
interface TurnAnswer { answer: string; cut: boolean }

/** The answer once the stop chain read it: a refused answer goes back to the model ONCE,
 *  with the reason, and the second answer stands whatever the chain would say of it. When that
 *  retry throws, a first answer that is not blank stands, with a warning. An act whose token
 *  budget ran out (BudgetExhaustedAnswer) gives its wrap-up as the answer, `cut`, and goes
 *  through no stop check: a second act would meet the same spent budget. An act stopped at its
 *  iteration cap (IterationsExhausted) answers the runtime's notice, with no stop check either. */
async function stopChecked(
  deps: Pick<MainLoopDeps, "llm" | "log" | "chains">, turn: TurnPrompt, mode: string, flags: BehaviorFlags,
  request: string, closingLine: string | null, pruningOf: () => Promise<ContextPruning>, profile: string | null = null,
): Promise<TurnAnswer> {
  let answer: string;
  try {
    answer = await runAct(deps, turn, mode, flags, await pruningOf(), profile);
  } catch (error) {
    const stopped = iterationsExhaustedOf(error);
    if (stopped !== null) {
      deps.log.warn(turnsRanOut(errorText(error)));
      return { answer: stopped.notice, cut: false };
    }
    const exhausted = budgetExhaustedAnswerOf(error);
    if (exhausted === null) throw error;
    deps.log.warn(budgetRanOut(errorText(error)));
    return { answer: exhausted.answer, cut: true };
  }
  const stop = runChain("stop", deps.chains?.stop ?? STOP_GUARDS, { request, answer, closingLine });
  if (stop.refusedBy === undefined) return { answer, cut: false };
  deps.log.info(stopCheckSendsBack(stop.refusedBy, String(stop.reason)));
  try {
    return { answer: await runAct(deps, { ...turn, request: buildStopRetryPrompt(turn.request, answer, stop.reason ?? "") }, mode, flags, await pruningOf(), profile), cut: false };
  } catch (error) {
    // A retry that fails (a provider error) never costs the turn an answer it had: the first one stands, said.
    if (answer.trim().length === 0) throw error;
    deps.log.warn(stopCheckRetryFailed(stop.refusedBy, errorText(error)));
    return { answer, cut: false };
  }
}

/** The flags of a turn under the session's `llm.profile`: the profile names the model, so a /model override is
 *  dropped and said once for the turn. Sent as the per-call model, it would replace the profile's own model, and a
 *  decision profile's escalation target with it (the runtime patches the same call configuration onto both). */
function underProfile(flags: BehaviorFlags, profile: string | null, log: Pick<Logger, "warn">): BehaviorFlags {
  if (profile === null || flags.model === "") return flags;
  log.warn(modelOverrideIgnored(flags.model, profile));
  return { ...flags, model: "" };
}

/** The state keys a turn reads, in ONE session_store call at its start (Orkeon #263): the behaviour flags, the
 *  output style, the hooks, the skills, the compaction breaker (read at the head and the tail) and the gate's
 *  warning. A key read and missing here costs its own call, as before. */
const TURN_STATE_KEYS = [
  EFFORT_STATE_KEY, PASSES_STATE_KEY, FAST_MODE_STATE_KEY, PROACTIVE_STATE_KEY, MODEL_PREFERENCE_STATE_KEY,
  OUTPUT_STYLE_STATE_KEY, HOOKS_STATE_KEY, SKILLS_STATE_KEY, AUTOCOMPACT_BREAKER_STATE_KEY, GATE_WARNED_KEY,
];

/** One turn: the answer, or why there was none. */
export async function runMainLoop(input: MainLoopInputs, loaded: LoadedCatalogue, given: MainLoopDeps): Promise<string> {
  // A path the user typed as the disk spells it names the VFS path from here on, in the transcript too; what a
  // fenced block quotes stays as typed.
  const layout = given.host === undefined ? IDENTITY_HOST : (await given.host()).layout;
  const request = textToVirtual(String(input.prompt ?? "").trim(), layout, { keepFenced: true });
  const prelude = parsePrelude(input.prelude);
  if (request.length === 0 && prelude?.as !== "request") return NO_PROMPT;
  // Every reader of the turn reads the state bag through this session: its keys come from one batch read.
  const session: SessionIo = { ...given.session, ...await stateSnapshot(given.session, TURN_STATE_KEYS) };
  const deps: MainLoopDeps = { ...given, session };
  const { log } = deps;
  // The prelude runs first, as the launching command's call (the gate does not ask):
  // a failure fails the run before any message is stored or any model is called.
  const prompt = prelude === null ? request : await withPreludeResult(request, prelude, deps);
  if (prompt.length === 0) return nothingToSend(prelude?.label ?? "the request");

  // The mode the catalogue was built for: the "mode:" prefix, else the session
  // default set by /mode, else the fallback (B-2 — built-in 'default' like the
  // original, or the opt-in 'permissions.fallback'), as the command resolved it.
  const { mode } = loaded;
  // Logged on EVERY turn the request did not name the mode of, not only when
  // /mode set one: a session running the fallback is exactly the case that used
  // to say nothing.
  const origin = modeOrigin(input);
  if (origin) log.info(`permission mode '${mode}' — ${origin}`);
  // A rule that changed the catalogue must announce itself. A catalogue silently
  // short of a tool is indistinguishable from a mode that never had it.
  const { catalogue } = loaded;
  if (catalogue.deniedByRule.length > 0) {
    log.warn(rulesRemoved(catalogue.deniedByRule.join(", ")));
  }
  for (const r of catalogue.inert) log.warn(ruleWithoutEffect(r.reason));
  const warning = await gateWarning(mode, deps);

  // B-9 / B-10: the persisted behavior flags, read ONCE per turn so prompt
  // assembly and the act() call cannot disagree about them mid-turn.
  const chosen = withEffortInput(await readBehaviorFlags(session), input as Record<string, unknown>);
  const flags = underProfile(chosen, llmProfileOf(input as Record<string, unknown>), log);

  // turn-start: a refusal ends the turn before anything is stored or any model is
  // called; the context lines are stored just before the request, so this turn and
  // the later ones read them in the history.
  const start = runChain("turn-start", deps.chains?.turnStart ?? TURN_START_GUARDS, {
    request: prompt, sessionStart: readStartOutput(input.sessionStart),
  });
  if (start.refusedBy !== undefined) {
    const text = refusedTurnText(start);
    log.warn(text);
    return text;
  }
  if (start.context.length > 0) await appendTurn(session, "user", buildTurnContextMessage(start.context));

  await appendTurn(session, "user", prompt);
  // Head-of-turn auto-compaction (F3): act() starts from a healthy buffer.
  await autoCompactGuarded(deps);
  const assembled = await buildTurnPrompt(prompt, mode, flags, deps, loaded.extras, loaded.scriptTools, loaded.rules, loaded.families,
    input.planApproval === true, { explorer: loaded.explorer, writer: loaded.writer, verifier: loaded.verifier });
  // A turn the provider failed throws (LlmFailure), as any failure of act does:
  // no answer is stored, the tail compaction does not run (the breaker counts
  // compactions, not turns), and the run fails with the provider's error, which
  // /assistant shows. The user's message stays in the buffer.
  // A call a decision stage blocked (DecisionBlockedError) is a decision, not an outage: the turn ends
  // with the block said, nothing stored after the user's message but the [tools] message of the calls that
  // ran before it (an edit made on disk stays on record), the run not failed.
  // The calls of a head-of-turn compaction are not the answer's: the trace starts with the act.
  deps.trace?.take();
  // One binding per act, the act a stop check asks for included: each asks the runtime for its own pruning. A binding
  // that fails costs the act its pruning, never the turn (as pruned-llm.ts does for the dev crews).
  const pruningOf = async (): Promise<ContextPruning> => {
    try {
      return deps.prune === undefined ? {} : await deps.prune();
    } catch {
      return {};
    }
  };
  // The turn's own act is routed once, the act a stop check asks for on the same profile and level. A /model override
  // names the model itself: nothing is asked under one. The level picked never passes the one in place.
  const routed = flags.model === "" ? await actRouted(deps.route, { crew: MAIN_TURN_ROUTE_NAME, brief: prompt }) : NOT_MOVED;
  const acted = withRoutedEffort(flags, routed.effort);
  let checked: { answer: string; cut: boolean };
  try {
    checked = await stopChecked(deps, assembled, mode, acted, prompt, readClosingLine(input.closingLine), pruningOf, routed.profile);
  } catch (error) {
    const block = decisionBlockOf(error);
    if (block === null) throw error;
    const ran = deps.trace?.take() ?? null;
    if (ran !== null) await appendTurn(session, "system", ran);
    const text = decisionBlockText(block);
    log.warn(text);
    return [warning, text].filter((part) => part !== null).join("\n\n");
  }
  const { answer, cut } = checked;
  const traced = deps.trace?.take() ?? null;
  if (traced !== null) await appendTurn(session, "system", traced);
  await appendTurn(session, "assistant", answer);
  await runEpilogue(input.epilogue, answer, deps);
  // Tail-of-turn: a verbose act() must not bequeath a saturated buffer.
  await autoCompactGuarded(deps);
  // The budget line is shown, never stored: the transcript keeps what the model said.
  return [warning, answer, cut ? BUDGET_EXHAUSTED_LINE : null].filter((part) => part !== null).join("\n\n");
}
