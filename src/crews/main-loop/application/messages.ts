// The text the operator reads from a main-loop turn: the answer's notes, the log lines, the crew's own failures.

import { NO_DECISION_MODEL_CAUSES } from "../../../shared/application/messages.ts";

// ── The turn's answer ────────────────────────────────────────────────────

export const NO_PROMPT = "No prompt provided.";

/** The answer when the prelude left nothing to send. */
export function nothingToSend(what: string): string {
  return `Nothing to send: ${what} came back empty.`;
}

/** The line the operator reads once per session when the host's permission gate is off. */
export function gateOffWarning(mode: string): string {
  return "⚠ the host's permission gate is off (Orkeon:Security:PermissionGate:Enabled is not true): " +
    `mode '${mode}' and the session's rules check nothing, every tool call runs. /permissions shows it.`;
}

/** The line shown under an answer the token budget cut short (Orkeon #218, the context counted once since #224):
 *  the model's last call, made without tools once the crew's budget was spent. */
export const BUDGET_EXHAUSTED_LINE =
  "⚠ the turn stopped on its token budget: the answer above is the model's wrap-up, made without tools, and may be cut short";

// ── Log lines ────────────────────────────────────────────────────────────

export const MODE_ORIGIN_BUILT_IN = "no mode given at launch, built-in 'default'";

/** The log line of a prelude about to run. */
export function preludeRunning(label: string, tool: string): string {
  return `${label}: ${tool}, before the turn`;
}

/** The warning when the token budget ran out. */
export function budgetRanOut(error: string): string {
  return `the token budget ran out: the model's wrap-up is the answer (${error})`;
}

/** The warning when the act stopped at its iteration cap. */
export function turnsRanOut(error: string): string {
  return `the turn stopped without a final answer: ${error}`;
}

/** The log line of a stop check that sends the answer back. */
export function stopCheckSendsBack(guard: string, reason: string): string {
  return `stop check '${guard}': the answer goes back once (${reason})`;
}

/** The warning when the stop check's retry failed. */
export function stopCheckRetryFailed(guard: string, error: string): string {
  return `stop check '${guard}': the retry failed (${error}); the first answer stands`;
}

/** The log line naming the flags off their defaults, all read from the session. */
export const sessionFlagsLine = (active: string): string => `session flags — ${active}`;
/** The same line when the turn's `effort` input set the level over the session's `/effort`. */
export const inputFlagsLine = (active: string): string => `turn flags (effort from the input) — ${active}`;

/** The log line of the effort an act was given, and what the provider receives when it is not that level. */
export function actEffort(level: string, maxIterations: number, sent: string): string {
  return `act — effort: ${level}${sent}, maxIterations: ${maxIterations}`;
}
/** The same line when the session stored no level and the host's own configuration asks for one. */
export function actHostEffort(level: string, maxIterations: number, sent: string): string {
  return `act — effort: none stored, the host asks for ${level}${sent}, maxIterations: ${maxIterations}`;
}
export const effortSentAs = (sent: string, model: string): string => ` (sent as '${sent}' to ${model})`;
export const effortNotSent = (model: string): string => ` (none sent to ${model})`;

/** The warning when a /model override is dropped under an `llm.profile`. */
export function modelOverrideIgnored(model: string, profile: string): string {
  return `/model override '${model}' ignored: llm.profile ${profile} is active`;
}

/** The warning naming the tools the permission rules removed. */
export function rulesRemoved(tools: string): string {
  return `permission rules removed: ${tools}`;
}

/** The warning of a permission rule that changes nothing. */
export function ruleWithoutEffect(reason: string): string {
  return `permission rule without effect: ${reason}`;
}

/** The warning when the auto-compact breaker is open. */
export function autoCompactSuppressed(failures: number): string {
  return `auto-compact suppressed (breaker open after ${failures} consecutive failures)`;
}

// ── A slot of a fan-out (explore_parallel, verify_claims) ──

/** Why a slot's body rejects once its fan-out settled without it (its ceiling, a cancel): the runtime says nothing of
 *  a stopped child that rejects, where an answer would reach the turn as a completion. */
export function slotRetired(key: string): string {
  return `slot: the fan-out settled without ${key}; its outcome is dropped`;
}

/** The refusal of the turn's spawn_agent that names a slot: the turn's callback refuses it before the runtime spawns,
 *  so it costs none of the turn's spawns. */
export function slotSpawnRefused(slot: string): string {
  return `spawn_agent: \`${slot}\` is a slot of explore_parallel or verify_claims and runs their inputs only; ` +
    "call that tool, or spawn_agent the agent `explorer` or `verifier`";
}

/** The refusal of the turn's spawn_agent of an agent one of its spawns still runs: the runtime runs one instance of an
 *  agent at a time, so a second waits for the first; the turn's callback refuses it, saying what runs them at once. */
export function spawnRunning(agent: string): string {
  return `spawn_agent: \`${agent}\` is still running from this message; one spawn_agent of it per message: put ` +
    "independent briefs in one explore_parallel call, or send this one once the first report is back";
}

// ── The explorer (a spawn_agent call reads its refusal as the call's result) ──

/** The refusal of a spawn_agent that names a slot of explore_parallel: a slot runs that tool's briefs alone, so no
 *  spawn escapes the session's rules on the explorer. */
export const EXPLORER_SLOT_REFUSAL =
  "explorer slot: it runs the briefs of explore_parallel only; spawn_agent the agent `explorer` for a lone brief";

export const EXPLORER_EMPTY_BRIEF = "explorer: the brief is empty; spawn_agent's input is the brief the explorer acts on";

/** The refusal of a brief over the size the explorer takes. */
export function explorerBriefTooLong(length: number, max: number): string {
  return `explorer: the brief is ${length} characters, over ${max}; send a shorter one`;
}

/** The line above the report of an explorer whose token budget ran out: its wrap-up, made without tools. */
export const EXPLORER_CUT_SHORT =
  "explorer: its token budget ran out, so this report is its wrap-up, cut short: what it leaves out was not checked";

/** The refusal of an explorer stopped at its cap of iterations: no report, nothing kept. */
export function explorerOutOfIterations(iterations: number): string {
  return `explorer: it used its ${iterations} tool-call turns without a report, and nothing it read comes back; ` +
    "send a narrower brief (one question, fewer paths or a smaller area)";
}

/** The log line of the explorer about to act. */
export function explorerRunning(length: number, mode: string): string {
  return `explorer: a brief of ${length} characters, in ${mode}`;
}

// ── The writer (a spawn_agent call reads its refusal as the call's result) ──

export const WRITER_EMPTY_BRIEF = "writer: the brief is empty; spawn_agent's input is the brief the writer acts on";

/** The refusal of a brief over the size the writer takes. */
export function writerBriefTooLong(length: number, max: number): string {
  return `writer: the brief is ${length} characters, over ${max}; hand the material as paths to read rather than inline`;
}

/** The refusal of a brief that names no target, or more than one. */
export function writerNoTarget(field: string): string {
  return `writer: the brief names no target; open it with one line '${field} <path>', the one file under /workspace ` +
    "the writer writes";
}


/** The line above the summary of a writer whose token budget ran out: its wrap-up, made without tools. */
export const WRITER_CUT_SHORT =
  "writer: its token budget ran out, so this summary is its wrap-up, cut short: read the target to see what it holds";

/** The refusal of a writer stopped at its cap of iterations: the target may hold part of the document. */
export function writerOutOfIterations(iterations: number, target: string): string {
  return `writer: it used its ${iterations} tool-call turns without a summary; ${target} may hold part of the ` +
    "document: read it, then finish it yourself or send a brief for the rest";
}

/** The log line of the writer about to act. */
export function writerRunning(target: string, length: number, mode: string): string {
  return `writer: ${target}, from a brief of ${length} characters, in ${mode}`;
}

// ── The verifier (a spawn_agent call reads its refusal as the call's result) ──

/** The refusal of a spawn_agent that names a slot of verify_claims: a slot runs that tool's claims alone, so no spawn
 *  escapes the session's rules on the verifier. */
export const VERIFIER_SLOT_REFUSAL =
  "verifier slot: it runs the claims of verify_claims only; call verify_claims, or spawn_agent the agent `verifier`";

export const VERIFIER_NO_CLAIMS = "verifier: no claim to check; its input is the claims, one per line, with the path:line each cites";

/** The refusal of an input over the size the verifier takes. */
export function verifierInputTooLong(length: number, max: number): string {
  return `verifier: the claims are ${length} characters, over ${max}; send fewer`;
}

/** The warning above a verifier's wrap-up when its token budget ran out. */
export const VERIFIER_CUT_SHORT =
  "verifier: its token budget ran out, so these verdicts are its wrap-up, cut short: a claim with no line was not checked";

/** The refusal of a verifier stopped at its cap of iterations: no verdict, nothing kept. */
export function verifierOutOfIterations(iterations: number): string {
  return `verifier: it used its ${iterations} tool-call turns without its verdicts; send fewer claims, each citing its lines`;
}

/** The log line of a verifier's act: the size of its input, its mode. */
export function verifierRunning(length: number, mode: string): string {
  return `verifier: claims of ${length} characters, in ${mode}`;
}

// ── The decision model in the fan-out (ADR 0052) ─────────────────────────

/** The line the operator reads once explore_parallel's joined reports were pruned. */
export const reportsPrunedLine = (sections: number, reports: number, chars: number): string =>
  `explore_parallel: ${sections} section(s) of ${reports} report(s) cut as the least relevant, about ${chars} characters freed`;

/** The warning when verify.rank is on and the host has no decision model: the verdicts come back in the call's order. */
export const VERIFY_RANK_WITHOUT_DECISION_MODEL =
  "verify.rank is on and the host has no decision model to ask: the confirmed claims are not ranked " +
  NO_DECISION_MODEL_CAUSES;
