// The act() messages of one main-loop turn: the reads of context-gather,
// rendered by the pure ../domain/prompt-assembly. The permission/toolset logic is
// pure in shared/domain/agent-policy/permission.

import { buildActPrompt, shellReadsOnly, toolsetFor } from "../../../shared/domain/agent-policy/permission.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { explorerReachable } from "../domain/explorer-charter.ts";
import { writerReachable } from "../domain/writer-charter.ts";
import { verifierReachable } from "../domain/verifier-charter.ts";
import { proactiveSuffix } from "../../../shared/domain/agent-policy/behavior-flags.ts";
import type { BehaviorFlags } from "../../../shared/domain/agent-policy/behavior-flags.ts";
import {
  assembleContext,
  buildGaugeBlock,
  buildHistoryBlock,
  buildMemoryBlock,
  buildStaticHeader,
  buildUserContextBlock,
  windowHistory,
  withoutCurrentRequest,
  buildPreferencesBlock,
  buildSkillsBlock,
  buildSuggestedSkillsBlock,
  buildHooksBlock,
} from "../domain/prompt-assembly.ts";
import {
  readInstructionsFile, readGauge, readGitContext, readLanguage, readMemoryByCategory,
  readOutputStyle, readHooks,
} from "./context-gather.ts";
import { readAttachedSkills } from "../../../shared/application/attached-skills.ts";
import type { AttachedSkill } from "../../../shared/application/attached-skills.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import type { Clock, Files, MemoryStore, SessionStore, Shell, Telemetry } from "../../../shared/application/ports.ts";
import { isoDay } from "../../../shared/domain/iso-day.ts";
import type { SessionMsg } from "../../../shared/domain/types.ts";
import type { ExtraTool, ToolFamilies } from "../../../shared/domain/agent-policy/permission.ts";

/** The ports the prompt of a turn is gathered from. */
export interface TurnContextDeps {
  shell: Shell;
  session: SessionStore;
  files: Files;
  telemetry: Telemetry;
  memory: MemoryStore;
  /** The layered settings, for the answer language; absent = no language preference. */
  config?: Pick<ConfigStore, "readValue">;
  /** The time now: the environment block carries its UTC day. */
  clock: Clock;
  /** The skills suggested for the request (shared/application/skills/suggest-skills), given the paths already
   *  attached; absent, none is suggested. */
  suggest?: (request: string, attached: readonly string[]) => Promise<AttachedSkill[]>;
}

/** One act() turn's messages: the byte-stable system prompt, the volatile context, the request. */
export interface TurnPrompt {
  system: string;
  /** The user message before the request (`ActOptions.context`); empty when no block renders. */
  context: string;
  /** The prompt: the request, its permission note, the proactive clause — the last user message. */
  request: string;
}

/** Which agents a spawn reaches this turn, as the crew was built (loadCatalogue decides them once, at load time). */
export interface TurnReach {
  explorer: boolean;
  writer: boolean;
  verifier: boolean;
}

/** The reach of `mode` under `rules`, for a caller that did not load a catalogue. */
const reachOf = (mode: string, rules: readonly PermissionRule[]): TurnReach =>
  ({ explorer: explorerReachable(rules), writer: writerReachable(mode, rules), verifier: verifierReachable(rules) });

/**
 * Assemble the act() messages of this turn: the byte-stable static header
 * (behaviour rules + tools + the project's instructions file) is the SYSTEM prompt,
 * the volatile blocks (preferences, skills, memory, hooks, environment, windowed
 * history, budget gauge) are the CONTEXT, and the request is the prompt, alone in the
 * last user message: the message a decision profile's guard judges (Orkeon #276).
 */
export async function buildTurnPrompt(
  prompt: string,
  mode: string,
  flags: BehaviorFlags,
  deps: TurnContextDeps,
  extras: readonly ExtraTool[] = [],
  scriptTools: readonly string[] = [],
  rules: readonly PermissionRule[] = [],
  families?: ToolFamilies,
  planApproval = false,
  reach: TurnReach = reachOf(mode, rules),
): Promise<TurnPrompt> {
  // /fast: skip the two advisory reads entirely, not just their rendering.
  // Rendering-only would keep paying for the memory listing and every skill file
  // read — the latency the flag exists to buy.
  const wantAdvisory = !flags.fast;
  const { shell, session, files, telemetry } = deps;
  const [instructions, memory, git, history, gauge, outputStyle, hooks, skills, language] = await Promise.all([
    readInstructionsFile(files),
    wantAdvisory ? readMemoryByCategory(deps.memory) : Promise.resolve({} as Record<string, string[]>),
    readGitContext(shell),
    session.readMessages().then((read) => read.messages).catch(() => [] as SessionMsg[]),
    readGauge(session, telemetry),
    readOutputStyle(session),
    readHooks(session),
    wantAdvisory ? readAttachedSkills(session, files) : Promise.resolve([] as AttachedSkill[]),
    readLanguage(deps.config),
  ]);
  // The skills that fit this request come after the ones a person attached, in a block of their own, for this turn only.
  const suggested = wantAdvisory && deps.suggest !== undefined ? await deps.suggest(prompt, skills.map((skill) => skill.path)) : [];
  const today = isoDay(deps.clock());

  return {
    system: buildStaticHeader({
      toolNames: toolsetFor(mode, extras, families), scriptTools, instructions, explorer: reach.explorer,
      writer: reach.writer,
      verifier: reach.verifier,
      shellReadsOnly: shellReadsOnly(mode),
    }),
    context: assembleContext({
      // All volatile, all in the context. An unconfigured session renders none
      // of the optional blocks.
      preferences: buildPreferencesBlock({ outputStyle, language }),
      skills: [buildSkillsBlock(skills), buildSuggestedSkillsBlock(suggested)].filter((block) => block.length > 0).join("\n\n"),
      memory: buildMemoryBlock(memory),
      hooks: buildHooksBlock(hooks),
      userContext: buildUserContextBlock({ ...git, date: today }),
      // The buffer already ends with this request: the task block carries it.
      history: buildHistoryBlock(windowHistory(withoutCurrentRequest(history, prompt))),
      gauge: buildGaugeBlock(gauge),
    }),
    // /proactive: the clause rides with the request, the last thing the model reads.
    // `planApproval`: the launching command asks for the plan's approval after the turn (MainLoopInputs).
    request: "## Request\n" + buildActPrompt(prompt, mode, planApproval) + proactiveSuffix(flags.proactive),
  };
}
