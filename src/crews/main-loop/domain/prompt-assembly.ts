// Prompt assembly for the main-loop act() turn — pure, no IO.
// Assembles the three messages of a turn. The static header (behaviour rules, tools,
// search playbook, the project's instructions file) is the SYSTEM prompt
// (`ActOptions.system`, a real `role:"system"` message). The volatile blocks
// (preferences, skills, memory, hooks, environment, history, gauge) are the CONTEXT
// (`ActOptions.context`, a user message of its own, Orkeon #276), in a fixed order;
// the request with its permission note is the prompt, the last user message. The
// system prompt is the absolute request prefix a provider caches, so it must be
// byte-identical turn after turn — no timestamps, no counters, no gauges; everything
// volatile goes in the context.
//
// The text of every block is written from the behaviour specification in
// docs/turn.md, "Prompt assembly" (ADR 0003).
//
// Run tests: node --test tests/crews/main-loop/domain/prompt-assembly.test.ts

import type { SessionMsg } from "../../../shared/domain/types.ts";
import { MEMORY_CATEGORIES } from "../../../shared/domain/agent-policy/memory-categories.ts";
import { isOutputStyle } from "../../../shared/domain/agent-policy/output-styles.ts";
import { pressureTier } from "../../../shared/domain/compaction-thresholds.ts";
import type { InstructionsFile } from "../../../shared/domain/instructions-file.ts";
import { isCompactBoundary } from "../../../shared/domain/compaction.ts";
import { isMarkedMessage } from "../../../shared/domain/marked-message.ts";

/** Sliding window over the session history (what exceeds it is the compaction's job). */
export const HISTORY_WINDOW = 50;

/** Cap per memory category in the prompt block. */
export const MAX_MEMORY_ENTRIES_PER_CATEGORY = 10;

import { describeSearchRouting } from "../../../shared/domain/search-routing.ts";
import { describeCodeIntelRouting } from "../../../shared/domain/code-intel-routing.ts";
import { CHAT_TOOLS, CHAT_WRITE_TOOLS, NETWORK_READ_TOOLS } from "../../../shared/domain/agent-policy/permission.ts";
import {
  answerLanguageLine, ASKING_BLOCK, CARE_BLOCK, FINISHING_BLOCK, gaugeLine, gitStatusLine, historyBlock, hooksBlock,
  IDENTITY_BLOCK, memoryBlock, outputStyleLine, PRESSURE_DIRECTIVES, projectInstructionsBlock, REPORTING_BLOCK,
  SCOPE_BLOCK, searchPlaybook, sessionBlock, skillsBlock, suggestedSkillsBlock, TONE_BLOCK, toolRealities, toolsBlock, trustBlock,
  VERIFICATION_BLOCK,
} from "./prompts.ts";
import { numberWord } from "./number-words.ts";
import { MAIN_LOOP_BUDGET } from "./turn-budget.ts";
import { MAX_BRIEFS } from "./explore-parallel.ts";

/** Ceiling on the authored part of the static header (the instructions file not
 *  counted): every rule costs tokens on every request, so a new rule has to fit or
 *  replace an older one. Raised from 9 000 when the catalogue gained the tools of
 *  Orkeon #180 (their names alone take some 330 characters), then from 9 500 for the
 *  question-to-tool routing of code-intel-routing.ts: without it the model answered
 *  "every base class" with a shell script of regular expressions instead of the index, then
 *  from 10 500 for the rules the prompt audit of 2026-11-01 found missing: `edit_file`, the
 *  reads of a turn in one message, `grep` for an exact text outside the code, then from 10 800 for the explorer's
 *  line: without it the model reaches for `spawn_agent` with an agent name it made up, and every call is refused, then
 *  from 11 200 for the chat family, offered only where an account is declared: its ten names and its rules (data
 *  written by others, writes on request, no resend, refusals told and not worked around) take some 900 characters, then
 *  from 12 200 for the explorer's trigger: a plan-mode turn asked to compare two repositories never spawned it and made
 *  every read itself, so the line now says when to spawn, when not to (a few files, files already read, one index
 *  call), the budget as a word and a brief one question wide, some 110 characters more than the line it replaced, then
 *  from 12 310 for the explorer as the playbook's first step: a live plan turn quoted that trigger from the tools
 *  section yet opened with `codebase_map` and made some 75 reads itself, so the trigger moved to where the model
 *  decides how to start, with the two rules it lacked there (one orienting call at most, and what was then a stop
 *  after about ten files read), some 185 characters once the tools line kept only what it must still say, then from 12 500 for what a
 *  review of that step found open: index calls count toward the stop as reads do, `spawn_agent` is said to be offered
 *  though not listed (the refusal note reads an unlisted tool as not offered), several briefs go out in one message
 *  rather than "in sequence" against the line that sends independent reads together, and briefs are grouped past
 *  the budget, some 165 characters, then from 12 700 for the briefs on the boundaries between repositories: a live
 *  plan turn comparing four repositories sent one brief per repository, none saw the client of one still reading
 *  fields the other's service had renamed, and the comparison missed its most serious finding; the step now asks,
 *  where repositories call each other, for one brief per boundary with the consumer and the service named and what
 *  it compares, and says every brief counts toward the spawns, some 235 characters once the rest of the step was
 *  tightened; the stop rule then said it holds for a question first sized narrow that grows (12 929); the briefs
 *  then went out in one explore_parallel call, run together, spawn_agent kept for a lone brief or a follow-up, within
 *  the same ceiling once the explorer's line dropped what the tool now says (12 949); from 12 950 to 13 000 for the
 *  search step saying that call holds every independent brief, never two, since two calls in one message ran one
 *  after the other (longest header 12 989); the step then delegated by default within its own length, the threshold
 *  of about ten retired (ADR 0046, longest header still 12 989); a change then read and edited only the ranges the
 *  reports cite, paid for by trimming the step (12 987); the writer's line, offered only where a spawn reaches it, paid for
 *  by shorter wording in other lines (ADR 0049, 12 994); the claims an answer rests on then went to the verifier where it
 *  can be reached, in place of the turn's check of a few cited lines (ADR 0051), the spawn budget then twelve (12 996);
 *  the turn's spot-check of one confirmed line, paid for by the long result's, the chat's and the index freshness lines (12 998);
 *  the reports' claims alone then went to the verifier, the brief rule became the explorer's, the answer re-read only
 *  spot-checked lines and a change briefed only past a handful of reads, paid for by the boundary's spawn clause the
 *  explorer's line already states and the change rule folded into the stop rule (12 988); the search step then sent
 *  the follow-ups the reports raise to a later explore_parallel call, spawn_agent kept for a lone or dependent brief,
 *  and a change started at the cited ranges rather than being confined to them, the explorer's line re-reading only
 *  what the turn checks or changes (13 000, writing modes with the chat tools, the explorer, the writer and the
 *  verifier reachable); the follow-ups then said independent and spawn_agent's brief one awaiting a report, paid for
 *  by a shorter route-by-file-type line (12 997, the same variants); spawn_agent then took one a message, the runtime
 *  refusing a second spawn of the explorer in one message as a recursion, paid for by shorter orienting and sizing
 *  words (12 999, the same variants). */
export const MAX_STATIC_HEADER_CHARS = 13_000;

/** What the session lets the turn deliver — chosen from the catalogue, so stable per mode. A read-only session that
 *  can spawn the explorer and is offered the search section is pointed to the first step of the playbook, where a
 *  wide survey goes to it. */
function describeSession(tools: readonly string[], explorer: boolean): string {
  return sessionBlock(tools.includes("file_write"), explorer && tools.includes("codebase_search"));
}

/** Where instructions come from, and how a request to remember is kept. The shared lessons tool, when the session
 *  offers it, is named as not the place for that fact: it files lessons for every session, not this user's note. */
function describeTrust(tools: readonly string[]): string {
  return trustBlock(tools.includes("memory_push"));
}

/** The tools that reach the web: the project's own sources come before them. */
const WEB_TOOLS: readonly string[] = ["web_search", ...NETWORK_READ_TOOLS];

/**
 * What the offered tools can and cannot do. Conditional on the catalogue, like the
 * search playbook: a read-only mode is not told how to write, and the line about the
 * shell appears only where the shell is offered, naming its reads where the mode offers it for them alone
 * (`shellReadsOnly`, the caller's). Stable per mode, so the cache holds.
 */
function describeToolRealities(
  tools: readonly string[], explorer: boolean, writer: boolean, verifier: boolean, shellReadsOnly: boolean,
): string {
  return toolRealities({
    fileRead: tools.includes("file_read"),
    editFile: tools.includes("edit_file"),
    fileWrite: tools.includes("file_write"),
    shell: tools.includes("shell_command"),
    shellReadsOnly,
    web: WEB_TOOLS.some((tool) => tools.includes(tool)),
    // spawn_agent is never in the catalogue: whether a spawn can reach the explorer is the caller's (explorerReachable).
    explorer,
    // The writer's, where a spawn reaches it (writerReachable): only in a mode that edits.
    writer,
    // The verifier's, where a spawn reaches it (verifierReachable): the explorer's line names it.
    verifier,
    spawns: numberWord(MAIN_LOOP_BUDGET.spawnedAgents),
    // The chat family is in the catalogue only when an account is declared (permission.ts ToolFamilies).
    chat: CHAT_TOOLS.some((tool) => tools.includes(tool)),
    chatWrites: CHAT_WRITE_TOOLS.some((tool) => tools.includes(tool)),
  });
}

/**
 * The search playbook — static per mode, so it sits above the cache boundary.
 *
 * Without it the model has a tool list and no policy: it reaches for shell grep
 * because grep is familiar, paying a process spawn per probe and reading stale
 * text the index has already parsed. The playbook states the order of preference
 * and the one fact the model cannot guess: results are already fresh — the tools
 * reindex edited files before answering, so it must never spend a call on
 * index_codebase again "just in case". The last resort depends on the catalogue:
 * the shell where it is offered, a plain read where it is not.
 */
function describeSearchPlaybook(
  tools: readonly string[], shellReadsOnly: boolean, explorer: boolean, verifier: boolean,
): string {
  return searchPlaybook({
    searchRouting: describeSearchRouting(tools),
    codeIntelRouting: describeCodeIntelRouting(tools),
    shell: tools.includes("shell_command"),
    shellReadsOnly,
    ragIngest: tools.includes("rag_ingest"),
    // When to spawn the explorer is the playbook's first step: the model decides there how to start.
    explorer,
    // Where the verifier can be reached, the claims an answer rests on go to it rather than to the turn's own reads.
    verifier,
    briefs: numberWord(MAX_BRIEFS),
  });
}

/**
 * Static header — the turn's SYSTEM prompt. MUST be byte-stable across turns
 * for a given mode: the behaviour rules, the sorted tool names with what those
 * tools can do, the search playbook when it applies, and the project's
 * instructions file verbatim (block omitted entirely when absent). Never put
 * numbers-of-the-day in here — as the absolute prefix of every request it is the
 * cache anchor, and (being a real system message) it carries system-level
 * authority over anything user-side, tool results included.
 */
export function buildStaticHeader(opts: {
  toolNames: readonly string[];
  /** The script tools of the session (`memory_recall`, `memory_push`): offered apart from the catalogue, so not
   *  listed under Tools, but the rules that name one read them. Stable per mode, as the catalogue is. */
  scriptTools?: readonly string[];
  instructions?: InstructionsFile;
  /** The explorer can be spawned (explorerReachable of the session's rules): the header names it. Stable per
   *  session, as the rules are. */
  explorer?: boolean;
  /** The writer can be spawned (writerReachable of the mode and the session's rules): the header names it. Stable per
   *  mode, as the rules are. */
  writer?: boolean;
  /** The verifier can be reached (verifierReachable of the session's rules): the search step hands it the claims an
   *  answer rests on. Stable per session, as the rules are. */
  verifier?: boolean;
  /** The mode offers `shell_command` for the calls it declares a read alone (permission.ts shellReadsOnly): the
   *  shell's lines name those reads. Stable per mode. */
  shellReadsOnly?: boolean;
}): string {
  const shellReadsOnly = opts.shellReadsOnly === true;
  const explorer = opts.explorer === true;
  const writer = opts.writer === true;
  const verifier = opts.verifier === true;
  // Sorted so a differently-ordered catalogue still yields the same bytes.
  const tools = [...opts.toolNames].sort();
  const parts = [
    IDENTITY_BLOCK, describeSession(tools, explorer), REPORTING_BLOCK, TONE_BLOCK, SCOPE_BLOCK,
    FINISHING_BLOCK, ASKING_BLOCK, VERIFICATION_BLOCK, CARE_BLOCK, describeTrust([...tools, ...(opts.scriptTools ?? [])]),
  ];
  if (tools.length > 0) {
    parts.push(toolsBlock(tools, describeToolRealities(tools, explorer, writer, verifier, shellReadsOnly)));
  }
  // The playbook only makes sense when the search tools are actually granted
  // (plan/dontAsk keep them; a hypothetical catalogue without codebase_search
  // must not advertise it).
  if (tools.includes("codebase_search")) {
    parts.push(describeSearchPlaybook(tools, shellReadsOnly, explorer, verifier));
  }
  const instructions = opts.instructions;
  if (instructions !== undefined && instructions.content.trim().length > 0) {
    parts.push(projectInstructionsBlock(instructions.file, instructions.content.trim()));
  }
  return parts.join("\n\n");
}

/** Memory block — fixed category order, empty categories omitted, capped. */
export function buildMemoryBlock(byCategory: Partial<Record<string, string[]>>): string {
  const sections: string[] = [];
  for (const category of MEMORY_CATEGORIES) {
    const entries = (byCategory[category] ?? []).filter((e) => e.trim().length > 0);
    if (entries.length === 0) continue;
    const capped = entries.slice(0, MAX_MEMORY_ENTRIES_PER_CATEGORY);
    sections.push(`### ${category}\n` + capped.map((e) => `- ${e}`).join("\n"));
  }
  return sections.length === 0 ? "" : memoryBlock(sections.join("\n"));
}

/** Volatile environment block (cwd, date, git status) — always below the cache boundary. */
export function buildUserContextBlock(c: { cwd: string; date?: string; gitStatus?: string }): string {
  const lines = [`## Environment`, `cwd: ${c.cwd}`];
  if (c.date !== undefined && c.date.trim().length > 0) lines.push(`date: ${c.date.trim()}`);
  if (c.gitStatus !== undefined && c.gitStatus.trim().length > 0) {
    lines.push(gitStatusLine(c.gitStatus.trimEnd()));
  }
  return lines.join("\n");
}

/** Keep the LAST `max` requests and answers (sliding window), with the marked messages ([tools], [turn-context],
 *  [compacted]) that sit between them and those just before the oldest one kept (its [turn-context], the summary of
 *  the compacted turns): a turn that called a tool takes as much of the window as one that did not.
 *  NB: the default is resolved in the body, NOT as a default parameter —
 *  `max = HISTORY_WINDOW` in the signature trips a Jint NRE when the bundled
 *  call resumes from an await (identifier lookup in default-param position). */
export function windowHistory(messages: SessionMsg[], max?: number): SessionMsg[] {
  const limit = max ?? HISTORY_WINDOW;
  if (limit <= 0) return [];
  let counted = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (!countsInWindow(messages[i])) continue;
    counted += 1;
    if (counted === limit) {
      let start = i;
      while (start > 0 && isMarkedMessage(String(messages[start - 1].content ?? ""))) start -= 1;
      return messages.slice(start);
    }
  }
  return messages;
}

/** A request or an answer: what the window counts. */
function countsInWindow(m: SessionMsg): boolean {
  return (m.role === "user" || m.role === "assistant") && !isMarkedMessage(String(m.content ?? ""));
}

/**
 * The buffer without the request being answered.
 *
 * The loop appends the user's message before it assembles the prompt, so the
 * buffer ends with the very request the task block carries: rendered as is, every
 * turn would send it twice. Only that trailing entry goes; an earlier identical
 * request is history.
 */
export function withoutCurrentRequest(messages: SessionMsg[], request: string): SessionMsg[] {
  const last = messages[messages.length - 1];
  const isRequest = last !== undefined && last.role === "user" && String(last.content).trim() === request.trim();
  return isRequest ? messages.slice(0, -1) : messages;
}

/** Render the windowed history as a transcript block ("" when empty). The
 *  compaction boundary is bookkeeping for the host (counting compactions), left
 *  out: the summary message that follows it says what it stands for. */
export function buildHistoryBlock(messages: SessionMsg[]): string {
  const shown = messages.filter((m) => !isCompactBoundary(m));
  if (shown.length === 0) return "";
  return historyBlock(shown.map((m) => `${m.role}: ${m.content}`).join("\n"));
}

// ── Session preferences and registries ──────────────────────────────────
//
// Every block below is VOLATILE and therefore below the cache boundary: a session
// preference in the static header would break the provider's prefix cache on the
// first /output-style, which is the one property the header's tests defend.

/**
 * Session preferences as a `<system-reminder>` — output style and language.
 *
 * `<system-reminder>` marks the text as coming from the environment rather than
 * from the user: a preference the operator set with /output-style or
 * `answer.language` is not part of the request being answered.
 *
 * Returns "" for the default style with no language, so an unconfigured
 * session's prompt carries no preference block at all.
 */
export function buildPreferencesBlock(p: { outputStyle?: string; language?: string }): string {
  const lines: string[] = [];
  const style = isOutputStyle(p.outputStyle) ? String(p.outputStyle) : "default";
  if (style !== "default") {
    lines.push(outputStyleLine(style));
  }
  const language = String(p.language ?? "").trim();
  if (language.length > 0) {
    lines.push(answerLanguageLine(language));
  }
  if (lines.length === 0) return "";
  return "<system-reminder>\n" + lines.join("\n") + "\n</system-reminder>";
}

/**
 * Declared hooks — what is declared, and the fact that nothing runs it yet.
 *
 * `/hooks` stores declarations; the engine that would run them is missing (it
 * waits on the runtime). Telling the model a hook exists while it never runs would
 * make it reason about a guarantee it does not have, so the block states the status.
 */
export function buildHooksBlock(hooks: ReadonlyArray<{ event?: string; command?: string }>): string {
  const valid = (hooks ?? []).filter((h) => String(h?.event ?? "").length > 0);
  if (valid.length === 0) return "";
  const rows = valid.map((h) => `- ${h.event}: ${String(h.command ?? "").trim()}`);
  return hooksBlock(rows.join("\n"));
}

/**
 * Attached skills as PROMPT FRAGMENTS.
 *
 * Each entry is `{ path, content }` — the path alone would tell the model a
 * playbook exists without letting it read one, which is worse than silence.
 * Content is capped per skill so one long playbook cannot crowd out the task.
 */
export const MAX_SKILL_FRAGMENT_CHARS = 4_000;

/** The sections of the skills that have content, each under its path and capped. */
function skillSections(skills: ReadonlyArray<{ path: string; content: string }>): string {
  const usable = (skills ?? []).filter((s) => String(s?.content ?? "").trim().length > 0);
  return usable.map((s) => {
    const body = String(s.content).trim().slice(0, MAX_SKILL_FRAGMENT_CHARS);
    const truncated = String(s.content).trim().length > MAX_SKILL_FRAGMENT_CHARS;
    return `### ${s.path}\n${body}${truncated ? "\n… (truncated)" : ""}`;
  }).join("\n\n");
}

export function buildSkillsBlock(skills: ReadonlyArray<{ path: string; content: string }>): string {
  const sections = skillSections(skills);
  return sections.length === 0 ? "" : skillsBlock(sections);
}

/** The skills suggested for the turn, in a block of their own: not the operator's word (suggestedSkillsBlock). */
export function buildSuggestedSkillsBlock(skills: ReadonlyArray<{ path: string; content: string }>): string {
  const sections = skillSections(skills);
  return sections.length === 0 ? "" : suggestedSkillsBlock(sections);
}

/** Budget/cost gauge — a <system-reminder>, tail of the volatile zone, with the
 *  conduct the pressure tier calls for (the tiers of shared/domain/compaction-thresholds.ts). */
export function buildGaugeBlock(g: {
  usedTokens: number;
  contextWindow: number;
  costUsd: number;
  totalTokens: number;
  totalCalls: number;
}): string {
  const lines = [gaugeLine(g)];
  const tier = pressureTier(g.usedTokens, g.contextWindow);
  if (tier !== "ok") lines.push(PRESSURE_DIRECTIVES[tier]);
  return "<system-reminder>\n" + lines.join("\n") + "\n</system-reminder>";
}

/** The parts of a turn's context, in cache-safe order: the user message `act` sends before the request
 *  (`ActOptions.context`, Orkeon #276). The static header is NOT here: it travels as the system prompt
 *  (`ActOptions.system`). The request is not here either: it is the prompt, the last user message alone,
 *  the one a decision profile's guard and route stages judge. */
export interface ContextParts {
  /** Session preferences (<system-reminder>) — first, they shape the answer. */
  preferences?: string;
  /** Attached skill fragments — instructions the operator opted into. */
  skills?: string;
  memory?: string;
  /** Declared hooks, with their not-running status. */
  hooks?: string;
  userContext?: string;
  history?: string;
  gauge?: string;
}

/**
 * Join the context's parts in fixed order, skipping empty blocks.
 *
 * Order, and why: from the most stable to the most volatile, so a provider's prefix
 * cache reaches as far into the context as it can. Preferences and skills change only
 * when the operator acts and govern HOW the rest is answered; memory and hooks are
 * standing context; the history only grows between compactions; the environment
 * (date, git status) can change every turn; the gauge changes every turn. The request
 * follows in a message of its own, the place a model is least likely to lose and the
 * one a decision guard judges without the context diluting it. A session that sets
 * nothing renders none of the optional blocks.
 *
 * No block lists the MCP servers: the tools they serve already join the catalogue
 * (`tools.extra`), and a section announcing servers the model cannot address
 * directly would be noise.
 */
export function assembleContext(p: ContextParts): string {
  const blocks = [
    p.preferences, p.skills, p.memory, p.hooks,
    p.history, p.userContext, p.gauge,
  ];
  return blocks.filter((b): b is string => b !== undefined && b.length > 0).join("\n\n");
}
