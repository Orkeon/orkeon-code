// /dev-batches: one run of the driver of a plan's batches (temp/04 L-7). It reads the plan, its sheets, its
// verdicts and its log, `.orkeon/dev/<code>/batches-state.md`; back from a batch's chain (`after`: the last
// lines of what dev-implement or dev-verify answered) it logs what came of that batch; then either it
// stops (a human decides), or it closes the plan (every batch done: one push, one pull request), or it runs
// the preflight, the review of a batch whose dependencies just closed, and names the next batch for the
// command to launch: JSON `{ lines, next?: { crew: "dev-implement", input } }`. With `concurrency` n from 2
// (temp/26 L8P-D1) it runs the next wave itself instead, at most n batches at once, each under its own worktree
// (run-wave.ts), and names itself next while nothing stopped: `next: { crew: "dev-batches", input }`, one hop a
// wave. A run that names its code
// keeps it, with what the command read at its dispatch, in `.orkeon/dev/batches-active.json`; the runs the
// chain launches name none and read it back. The batch's own work (its steps, its audit, its commit) is
// dev-implement's: this crew writes only the log, the run record and the pull request's body - and, in a parallel
// run, the files it seeds and harvests and the merges of the VALID batches.
import type { Files, Llm, Logger, Shell } from "../../../shared/application/ports.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import type { PullRequestOpener } from "../../../shared/application/git/commit-files.ts";
import { defaultBranch, runGit } from "../../../shared/application/git/commit-files.ts";
import { loadDevCode, loadDevContext } from "../../../shared/application/dev/load-dev-context.ts";
import type { DevCode } from "../../../shared/application/dev/load-dev-context.ts";
import type { WorkFolder } from "../../../shared/application/dev/resolve-work-folder.ts";
import { preflight } from "../../../shared/application/dev/preflight.ts";
import { resolveCheckouts } from "../../../shared/application/dev/resolve-checkouts.ts";
import { rootedShell } from "../../../shared/application/dev/rooted-shell.ts";
import { findRepoPack } from "../../../shared/application/dev/find-repo-pack.ts";
import type { CheckoutRoot } from "../../../shared/domain/dev/checkouts.ts";
import { WORKSPACE_ROOT } from "../../../shared/domain/dev/checkouts.ts";
import { batchRepositoryProblems } from "../../../shared/domain/dev/plan-format.ts";
import { runSubAgent } from "../../../shared/application/agents/run-sub-agent.ts";
import { isCode } from "../../../shared/domain/dev/artefacts.ts";
import { checkConcurrency, concurrencyModeRefusal } from "../../../shared/domain/dev/batches-concurrency.ts";
import { readMemoryDir } from "../../../shared/application/shared-memory/memory-settings.ts";
import { readLanguage } from "../../../shared/application/answer-language.ts";
import { batchWaves, sheetAnchorPaths } from "../domain/batch-waves.ts";
import { runWave, serialQueue } from "./run-wave.ts";
import { batchWorktreeName, worktreePlace } from "../../../shared/domain/git/worktree.ts";
import type { BatchOutcome, BatchRun, WaveResult } from "./run-wave.ts";
import { BATCHES_ACTIVE_RECORD, parseBatchesState } from "../../../shared/domain/dev/batches-state.ts";
import type { BatchesLogEntry } from "../../../shared/domain/dev/batches-state.ts";
import {
  GAPS_ROUNDS_MAX, closeCommand, correctionCommand, gapsFinding, gapsRoundsOf, isUnfinishedSection, lastVerdict,
} from "../../../shared/domain/dev/verdict-format.ts";
import { NEXT_BATCH_REVIEWER_CHARTER } from "../../../shared/domain/dev/reviewer-charter.ts";
import { charterCatalogue } from "../../../shared/domain/agents/charter.ts";
import type { CarriedText } from "../../../shared/domain/dev/carried-text.ts";
import { REVIEW_ANSWER_SCHEMA, reviewChecks } from "../../../shared/domain/dev/review-answer.ts";
import { reviewSystem } from "../../../shared/domain/dev/prompts.ts";
import { buildReviewAnswerPrompt, buildReviewBrief } from "../../../shared/domain/dev/review-brief.ts";
import { parseSessionRules } from "../../../shared/domain/git/pull-request.ts";
import {
  GIT_CURRENT_BRANCH_COMMAND, GIT_HEAD_COMMAND, gitShowNamesCommand, gitShowPatchCommand, shellQuote, workBranchFromPattern,
} from "../../../shared/domain/git/close.ts";
import { policyFor } from "../../../shared/domain/agent-policy/mode-policy.ts";
import { nextBatch, waveOrder } from "../domain/wave-order.ts";
import type { BatchNode } from "../domain/wave-order.ts";
import { appendToLog, batchesLogPath, closedLine, eventLine, lastEntryOf, reviewPending } from "../domain/batches-log.ts";
import { REVIEW_NOT_RUN } from "../domain/markers.ts";
import { CLOSE_STOP } from "../../dev-implement/domain/markers.ts";
import { changedTitle } from "./prompts.ts";
import { CHAIN_ANSWERED_NOTHING, FILES_NOT_READ, HASH_NOT_READ, NO_REVIEWER, NO_RUN_TO_GO_ON, backOnBranch, branchBlocked, closeStop, CLOSED_BY_EARLIER_RUN, closeRepositoriesBlocked, concurrencyRefused, detachedHead, inRepository, runGoesOnInWorktrees, doneAndCommitted, everyBatchDone, everyBatchDoneArrow, humanDecidesAgain, humanDecidesClose, humanDecidesCorrection, humanDecidesStops, keptByParallelRun, launchLine, logNotWritten, logUnwritableThen, nextWaveFollows, noBranchFromPattern, noPlanUnder, notAWorkCodeBlocked, notMarkedDone, preflightBlocked, blockedReadOnlyMode, recordNotWritten, repositoryHead, relaunchedRound, resumeAudit, reviewGaps, batchReviewNotRun, runGoesOn, runInProgress, settleBlocking, validNotCommitted, waitForChain, wavesUnreadable, workOutsideMounts } from "./messages.ts";
import { branchCreated as workBranchCreated } from "../../../shared/application/git/messages.ts";
import type { BatchEvent } from "../domain/batches-log.ts";
import { closePlan } from "./plan-close.ts";
import type { MergedBatch, PlanClose } from "./plan-close.ts";
import { WORKSPACE, workspaceRelative } from "../../../shared/domain/vfs.ts";
import { listProjectFiles } from "../../../shared/application/dev/project-files.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";
import { isCommitHash } from "../../../shared/domain/git/close.ts";
import { nextBatchHop } from "../../../shared/domain/dev/batch-hop.ts";

export const ACTIVE_RECORD = BATCHES_ACTIVE_RECORD;
const AFTER_LINES = 20;

/** What the dispatch read and a chained run cannot: the session's mode and rules, the github tool, the
 *  /hooks registry, the /effort level, and `memoryRecall: false` when a session rule denies it. */
export interface BatchesContext {
  permissionMode: string; permissionRules: string[]; githubTool: boolean;
  hooks: unknown[]; effort: string | null; memoryRecall?: false;
  /** The batches at once of a parallel run (2 to 4); absent, one. */
  concurrency?: number;
}

export interface DevBatchesInputs {
  /** The work code; absent, the run the record names goes on. */
  code?: unknown;
  pr?: unknown;
  /** The last lines of what the batch's chain answered: this run logs what came of it. */
  after?: unknown;
  /** The commit the close of the batch made, when its chain ended with one. */
  committed?: unknown;
  /** How many batches at once, 1 to 4: 1 (absent) is the sequential run; a chained run reads the record's. */
  concurrency?: unknown;
  /** True: the crew was built with a wave's budget (batches-budget.ts driverBudget), as a run in a folder of several
   *  repositories needs even one batch at a time; a run there without it hands itself on with it, before any batch. */
  wave?: unknown;
  /** True: the hop of a typed run, whose first wave proves git under a worktree first (run-wave.ts). */
  probe?: unknown;
  permissionMode?: unknown; permissionRules?: unknown; githubTool?: unknown;
  hooks?: unknown; effort?: unknown; memoryRecall?: unknown;
}

export interface DevBatchesDeps {
  files: Files; shell: Shell; config: Pick<ConfigStore, "readValue">; log: Pick<Logger, "info" | "warn">;
  clock: () => Date;
  /** The reviewer of the next batch (read tools only), under the run's hooks and effort; none: not run, and said. */
  reviewerFor?(context: BatchesContext): Pick<Llm, "act" | "extract">;
  /** The route of the next batch's reviewer's act to a cheaper or stronger profile (shared/application/agents/route-agent.ts actRoute);
   *  absent, the act runs on the crew's profile. */
  route?: ActRoute;
  /** The pull-request opener for the context read at the dispatch; none: the command is handed over. */
  openerFor?(context: BatchesContext): PullRequestOpener | undefined;
  /** A parallel run's batch, run by a batch agent under its worktree; none: a parallel run is refused. */
  runBatch?(run: BatchRun, context: BatchesContext): Promise<BatchOutcome>;
  /** git's top as an agent under `root` sees it, before the first wave of a typed run (run-wave.ts). */
  probe?(root: string): Promise<{ exitCode: number; top: string }>;
  /** After a batch's GAPS verdict in a parallel run, over the work folder of its kept worktree (`vfsPath`), where its
   *  verdict stays: the mistakes harvested (M-7). */
  afterGaps?(work: Pick<WorkFolder, "folder" | "vfsPath">): Promise<string[]>;
}

export interface BatchesAnswer {
  lines: string[];
  next?: { crew: "dev-implement" | "dev-batches"; input: Record<string, unknown> };
}

interface ActiveRecord {
  code: string | null; pr: boolean; context: BatchesContext;
  /** In a folder of several repositories, those whose close already pushed and handed over its pull request: a close
   *  typed again after another failed does not push nor open theirs a second time. */
  closedRepositories: string[];
}

const answer = (lines: string[], next?: BatchesAnswer["next"]): string =>
  JSON.stringify(next === undefined ? { lines } : { lines, next });
const flag = (v: unknown): boolean => v === true || v === "true";
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function contextOf(raw: DevBatchesInputs | Record<string, unknown>): BatchesContext {
  const r = raw as DevBatchesInputs;
  return {
    permissionMode: typeof r.permissionMode === "string" ? r.permissionMode : "",
    permissionRules: strings(r.permissionRules),
    githubTool: flag(r.githubTool),
    hooks: Array.isArray(r.hooks) ? r.hooks : [],
    effort: typeof r.effort === "string" && r.effort !== "" ? r.effort : null,
    ...(r.memoryRecall === false ? { memoryRecall: false as const } : {}),
    ...(typeof r.concurrency === "number" && r.concurrency > 1 ? { concurrency: r.concurrency } : {}),
  };
}

async function readRecord(files: Pick<Files, "read">): Promise<ActiveRecord | null> {
  try {
    const parsed = JSON.parse(await files.read(ACTIVE_RECORD)) as { code?: unknown; pr?: unknown; context?: unknown; closedRepositories?: unknown };
    const code = typeof parsed.code === "string" && isCode(parsed.code) ? parsed.code : null;
    const context = parsed.context !== null && typeof parsed.context === "object" ? parsed.context as Record<string, unknown> : {};
    return { code, pr: parsed.pr === true, context: contextOf(context), closedRepositories: strings(parsed.closedRepositories) };
  } catch {
    return null;
  }
}

/** True when the log of `code`'s run ends closed: a record left naming it (its last write failed) holds nothing. */
async function runClosed(files: Pick<Files, "read">, code: string): Promise<boolean> {
  try {
    return parseBatchesState(await files.read(batchesLogPath(code))).closed;
  } catch {
    return false;
  }
}

/** The log, appended in memory and written once per run. */
class LogBook {
  readonly path: string;
  readonly code: string;
  text: string | null;
  private readonly added: string[] = [];
  constructor(path: string, code: string, text: string | null) { this.path = path; this.code = code; this.text = text; }
  add(line: string): void { this.added.push(line); }
  entries(): BatchesLogEntry[] { return parseBatchesState(appendToLog(this.text, this.code, this.added)).entries; }
  closed(): boolean { return parseBatchesState(appendToLog(this.text, this.code, this.added)).closed; }
  /** Writes what was added; the line saying it could not, else null. */
  async save(files: Pick<Files, "write">): Promise<string | null> {
    if (this.added.length === 0) return null;
    try {
      await files.write(this.path, appendToLog(this.text, this.code, this.added));
      return null;
    } catch (e) {
      return logNotWritten(workspaceRelative(this.path), firstLineOf(e));
    }
  }
}

const OPENING: ReadonlySet<string> = new Set(["launched", "relaunched"]);

/** The batches as the order sees them: their dependencies (the summary row's, else the sheet's) and whether done. */
export function batchNodes(dev: DevCode): BatchNode[] {
  const plan = dev.plan?.plan;
  if (!plan) return [];
  return plan.batches.map((b) => {
    const row = plan.summary.find((r) => r.id === b.id);
    const sheet = dev.sheets.find((s) => s.batch === b.id)?.sheet;
    return {
      id: b.id,
      dependsOn: row !== undefined ? row.dependsOn : sheet?.dependsOn ?? [],
      done: b.state.kind === "done" || sheet?.doneDate !== undefined,
    };
  });
}

/** What came of a batch the chain ran and did not close: the event logged, the line said. `launched` is the audits
 *  the batch's verdict file held at its launch. */
function stopOf(dev: DevCode, batch: string, after: readonly string[], launched: number): { event: BatchEvent; detail: string } {
  // An audit the budget stopped since the launch wrote a GAPS verdict and answered BLOCKED: it is a round of GAPS,
  // relaunched without a correction (its resume audits the batch again), counted toward the rounds a human takes.
  const latest = dev.verdicts.filter((v) => v.batch === batch).at(-1)?.file.sections.at(-1);
  if (latest?.verdict === "GAPS" && isUnfinishedSection(latest) && auditsOf(dev, batch) > launched) return { event: "returned", detail: "GAPS" };
  // The audit's own BLOCKED line too, for any other stop it names.
  const blocked = after.map((l) => l.trim().replace(/^dev-verify: (?=BLOCKED)/, "")).find((l) => l.startsWith("BLOCKED"));
  if (blocked !== undefined) return { event: "stopped", detail: `BLOCKED — ${blocked.replace(/^BLOCKED\s*—?\s*/, "")}` };
  const verdicts = dev.verdicts.filter((v) => v.batch === batch);
  const verdict = verdicts.length === 0 ? null : lastVerdict(verdicts[verdicts.length - 1].file);
  if (verdict?.verdict === "GAPS") return { event: "returned", detail: "GAPS" };
  if (verdict?.verdict === "VALID") {
    const failed = after.map((l) => l.trim()).find((l) => l.startsWith("✗"));
    return { event: "stopped", detail: closeStop(failed?.replace(/^✗\s*/, "")) };
  }
  const first = after.map((l) => l.trim()).find((l) => l !== "");
  return { event: "stopped", detail: `BLOCKED — ${first ?? CHAIN_ANSWERED_NOTHING}` };
}

/** The verdict of the batch's latest audit section; null while that audit has written none (it may still run). */
function latestVerdict(dev: DevCode, batch: string): string | null {
  const files = dev.verdicts.filter((v) => v.batch === batch);
  return files.at(-1)?.file.sections.at(-1)?.verdict ?? null;
}

/** The launch's detail: the audits the batch's verdict file held then, so that a typed run can tell an audit since. */
const AUDITS_DETAIL = "audits";

/** The audits (dated sections) of the batch's verdict file now. */
function auditsOf(dev: DevCode, batch: string): number {
  return dev.verdicts.filter((v) => v.batch === batch).reduce((n, v) => n + v.file.sections.length, 0);
}

/** The audits a launch line recorded; a line without the count (an older log) counts every audit as before it. */
function auditsAtLaunch(detail: string): number {
  const m = /(?:^|\s)audits (\d+)\b/.exec(detail);
  return m === null ? Number.POSITIVE_INFINITY : Number(m[1]);
}

/** The text of the batch's verdict file, null when it cannot be read. */
async function verdictText(files: Pick<Files, "read">, vfsPath: string, dev: DevCode, batch: string): Promise<string | null> {
  const verdict = dev.verdicts.filter((v) => v.batch === batch).at(-1);
  if (verdict === undefined) return null;
  try {
    return await files.read(`${vfsPath}/${dev.code}/${verdict.name}`);
  } catch {
    return null;
  }
}

/** The detail of a relaunch after a GAPS verdict: its round, the audits the verdict file holds (a typed run tells an
 *  audit since by them), and the correction it carries. */
function gapsRelaunchDetail(round: number, audits: number, finding: string | undefined): string {
  return `round ${round}, ${AUDITS_DETAIL} ${audits}${finding === undefined ? "" : ` — correction: ${finding}`}`;
}

/** The work branch of a run: the pattern's first alternative before `/`, then the code. */
export function batchesBranchName(pattern: string, code: string): string | null {
  return workBranchFromPattern(pattern, code);
}

/** On the default branch with `contrib.branch`, the run's work branch is created; the line, or the refusal. */
async function ensureWorkBranch(
  shell: Pick<Shell, "run">, pattern: string | undefined, code: string,
): Promise<{ ok: true; line: string | null } | { ok: false; line: string }> {
  const wanted = pattern?.trim();
  if (!wanted) return { ok: true, line: null };
  const current = await runGit(shell, GIT_CURRENT_BRANCH_COMMAND);
  const branch = current.exitCode === 0 ? current.stdout.trim() : "";
  const base = await defaultBranch(shell);
  if (branch === "" || base === null || branch !== base) return { ok: true, line: null };
  const name = batchesBranchName(wanted, code);
  if (name === null) return { ok: false, line: noBranchFromPattern(wanted) };
  const exists = await runGit(shell, `git rev-parse --verify --quiet ${shellQuote(`refs/heads/${name}`)}`);
  const made = await runGit(shell, exists.exitCode === 0 ? `git switch ${shellQuote(name)}` : `git switch -c ${shellQuote(name)}`);
  if (made.exitCode !== 0) {
    return { ok: false, line: `git switch ${exists.exitCode === 0 ? "" : "-c "}${name} failed (${(made.stderr || made.stdout).trim().split("\n")[0] || `exit ${made.exitCode}`})` };
  }
  return { ok: true, line: exists.exitCode === 0 ? backOnBranch(name) : workBranchCreated(name, branch, wanted) };
}

/** Where a batch's git runs, and the subfolder of its repository in a folder of several (none in one checkout): the
 *  paths it reads are given from the opened folder, where the reviewer runs. */
interface BatchGit { shellOf(batch: string): Pick<Shell, "run">; subfolderOf(batch: string): string | undefined }

/** A path of `batch`'s repository as the opened folder reads it. */
const openedPath = (git: BatchGit, batch: string, path: string): string => {
  const sub = git.subfolderOf(batch);
  return sub === undefined ? path : `${sub}/${path}`;
};

/** The closed batches a review is told about: each one's commit and its files. */
async function closedInventory(git: BatchGit, merged: readonly MergedBatch[], deps: readonly string[]): Promise<string> {
  const out: string[] = [];
  for (const m of merged.filter((x) => deps.includes(x.batch))) {
    if (!isCommitHash(m.hash)) continue;
    const r = await runGit(git.shellOf(m.batch), gitShowNamesCommand(m.hash));
    const files = r.exitCode === 0 ? r.stdout.split("\n").map((l) => l.trim()).filter((l) => l !== "").map((p) => openedPath(git, m.batch, p)) : [];
    out.push(`${m.batch} ${m.hash}: ${files.slice(0, 20).join(", ") || FILES_NOT_READ}${files.length > 20 ? `, and ${files.length - 20} more` : ""}`);
  }
  return out.join("\n");
}

/** What the review's brief carries: the next batch's sheet, what each closed dependency changed (`git show`), then
 *  the plan, so the reviewer reads from the brief instead of opening the plan folder and the tree file by file. A
 *  text that cannot be read is left out: the brief still names the file, and the reviewer opens it. */
async function reviewMaterial(
  deps: Pick<DevBatchesDeps, "files">, git: BatchGit, vfsPath: string | null, dev: DevCode, sheetName: string, planName: string,
  merged: readonly MergedBatch[], dependsOn: readonly string[],
): Promise<CarriedText[]> {
  const out: CarriedText[] = [];
  const planFile = async (name: string): Promise<void> => {
    if (vfsPath === null) return;
    try {
      const shown = `${dev.shown}/${name}`;
      out.push({ title: shown, path: shown, text: await deps.files.read(`${vfsPath}/${dev.code}/${name}`) });
    } catch {
      // Left to read.
    }
  };
  await planFile(sheetName);
  for (const m of merged.filter((x) => dependsOn.includes(x.batch))) {
    if (!isCommitHash(m.hash)) continue;
    const r = await runGit(git.shellOf(m.batch), gitShowPatchCommand(m.hash, git.subfolderOf(m.batch)));
    if (r.exitCode === 0 && r.stdout.trim() !== "") out.push({ title: changedTitle(m.batch, m.hash.slice(0, 7)), text: r.stdout });
  }
  await planFile(planName);
  return out;
}

function mergedOf(entries: readonly BatchesLogEntry[]): MergedBatch[] {
  const out = new Map<string, string>();
  for (const e of entries) if (e.batch !== undefined && e.event === "merged") out.set(e.batch, e.detail.split(" ")[0] ?? "");
  return [...out].map(([batch, hash]) => ({ batch, hash }));
}

/** Every batch of the plan in its order, with the commit the log names (none for one closed before the run). */
function everyDone(order: readonly string[], merged: readonly MergedBatch[]): MergedBatch[] {
  return order.map((batch) => merged.find((m) => m.batch === batch) ?? { batch, hash: "" });
}

/** The first wave of the open batches, at most `n`, their anchors read from their sheets; none when it cannot be read. */
async function nextWave(files: Pick<Files, "read">, dev: DevCode, nodes: readonly BatchNode[], folder: string | null, n: number): Promise<string[]> {
  const batches = [];
  for (const node of nodes) {
    const sheet = dev.sheets.find((s) => s.batch === node.id);
    let anchors: string[] = [];
    if (!node.done && sheet !== undefined && folder !== null) {
      try {
        anchors = sheetAnchorPaths(await files.read(`${folder}/${dev.code}/${sheet.name}`));
      } catch {
        anchors = [];
      }
    }
    batches.push({ id: node.id, dependsOn: node.dependsOn, anchors, done: node.done });
  }
  const waves = batchWaves(batches);
  return waves.ok && waves.waves.length > 0 ? waves.waves[0].slice(0, n) : [];
}

async function listOrNone(files: Pick<Files, "list">, path: string): Promise<string[]> {
  try {
    return (await files.list(path, 200)).map((n) => n.replace(/\/+$/, "").split("/").pop() ?? "");
  } catch {
    return [];
  }
}

export async function runDevBatches(input: DevBatchesInputs, deps: DevBatchesDeps): Promise<string> {
  const lines: string[] = [];
  // 0. How many at once: nothing is read or written for a value out of 1..4.
  const concurrency = checkConcurrency(input.concurrency);
  if (!concurrency.ok) return answer([`BLOCKED — ${concurrency.line}`]);
  // 1. The run: the code named, kept with the dispatch's context; else the one the record names.
  let code: string;
  let pr: boolean;
  let context: BatchesContext;
  // A typed /dev-batches (its dispatch passes the session's mode) and a chained run (`after`, its `completed`
  // reading the session again before the hop, Orkeon #220) bring the context as it is now; a chained run whose
  // read failed reads it back. The record is written once the plan is found and the mode allows the run.
  const fresh = typeof input.permissionMode === "string";
  let record: ActiveRecord | null = null;
  // The record of this plan's run in progress, read back by a typed run that names no --concurrency.
  let prior: ActiveRecord | null = null;
  if (typeof input.code === "string" && input.code.trim() !== "") {
    code = input.code.trim();
    if (!isCode(code)) return answer([notAWorkCodeBlocked(code)]);
    // Another plan's run in progress keeps its record: overwritten, a typed close of one of its batches would push.
    const active = await readRecord(deps.files);
    if (active !== null && active.code !== null && active.code !== code && !await runClosed(deps.files, active.code)) {
      return answer([
        runInProgress(active.code, workspaceRelative(ACTIVE_RECORD), code),
      ]);
    }
    pr = flag(input.pr);
    context = contextOf(input);
    if (active !== null && active.code === code && !await runClosed(deps.files, code)) prior = active;
  } else {
    record = await readRecord(deps.files);
    if (record === null || record.code === null) {
      return answer([NO_RUN_TO_GO_ON]);
    }
    code = record.code;
    pr = record.pr || flag(input.pr);
    // A typed run without a code brings its whole context (the /effort level, the hooks, as they are now). A chained
    // hop (`after`) brings the mode, rules and github tool its `completed` read again (Orkeon #220) over the hooks,
    // effort, memory rule and concurrency the record kept; a hop whose read failed reads them all back.
    const chained = Array.isArray(input.after);
    const { permissionMode, permissionRules, githubTool } = contextOf(input);
    context = !fresh ? record.context : chained ? { ...record.context, permissionMode, permissionRules, githubTool } : contextOf(input);
    prior = record;
  }
  const mode = context.permissionMode.trim();
  if (mode !== "" && policyFor(mode).readOnly) {
    return answer([...lines, blockedReadOnlyMode(mode, code)]);
  }
  // The value the run names (a typed --concurrency 1 included: back to one at a time); none, the value of the plan's
  // run in progress, typed or chained (a refused hop typed again goes on as it was); else one.
  const parallel = input.concurrency !== undefined ? concurrency.value : prior?.context.concurrency ?? 1;
  if (parallel > 1) {
    context = { ...context, concurrency: parallel };
    // Checked again here: a chained run's mode is the one the record kept (L8P-D14).
    const modeRefused = concurrencyModeRefusal(parallel, mode);
    if (modeRefused !== null) return answer([...lines, `BLOCKED — ${modeRefused}`]);
    if (deps.runBatch === undefined) return answer([...lines, concurrencyRefused(parallel)]);
  } else if (context.concurrency !== undefined) {
    const { concurrency: _, ...one } = context;
    context = one;
  }

  // 2. The plan and what was done of it.
  const ctx = await loadDevContext({ files: deps.files, shell: deps.shell, config: deps.config });
  lines.push(...ctx.warnings.slice(0, 5).map((w) => `⚠ ${w}`));
  if (ctx.work.vfsPath === null) return answer([...lines, workOutsideMounts(ctx.work.folder)]);
  const lookup = await loadDevCode({ files: deps.files }, ctx.work, code);
  if (lookup.found === null) {
    const known = lookup.codes.length > 0 ? ` (codes: ${lookup.codes.slice(0, 10).join(", ")})` : "";
    return answer([...lines, noPlanUnder(ctx.work.folder, code, known)]);
  }
  const dev = lookup.found;
  // The checkouts: the one opened, or the repositories of a folder of several, each batch run in its own (ADR 0054).
  // A folder git cannot place is run as before, as one checkout.
  const resolved = await resolveCheckouts("dev-batches", deps.shell, deps.files);
  const repos = "kind" in resolved && resolved.kind === "multi" ? resolved.roots : null;
  const rootOf = (batch: string): CheckoutRoot => {
    const name = dev.plan?.plan.batches.find((b) => b.id === batch)?.repository;
    return repos?.find((r) => r.name === name) ?? WORKSPACE_ROOT;
  };
  const shellOf = (batch: string): Pick<Shell, "run"> => rootedShell(deps.shell, rootOf(batch));
  const batchGit: BatchGit = { shellOf, subfolderOf: (batch) => (repos === null ? undefined : rootOf(batch).name || undefined) };
  const reposOf = (ids: readonly string[]): CheckoutRoot[] =>
    repos === null ? [] : repos.filter((r) => ids.some((id) => rootOf(id).name === r.name));
  const repoProblems = dev.plan === null ? [] : batchRepositoryProblems(dev.plan.plan, repos?.map((r) => r.name) ?? [], new Map(dev.sheets.map((s) => [s.batch, s.sheet]))).map((p) => p.message);
  const writeRecord = async (value: object): Promise<void> => {
    try {
      await deps.files.write(ACTIVE_RECORD, `${JSON.stringify(value, null, 2)}\n`);
    } catch (e) {
      lines.push(recordNotWritten(firstLineOf(e), code));
    }
  };
  const closedBefore = prior?.closedRepositories ?? [];
  if (record === null || fresh || flag(input.pr) !== record.pr || record.context.concurrency !== context.concurrency) {
    await writeRecord({ code, pr, context, ...(closedBefore.length === 0 ? {} : { closedRepositories: closedBefore }) });
  }
  // The crew's budget is sized when it is built, from the concurrency and the wave its input names (batches-budget.ts):
  // a run that follows its record's, or one in a folder of several repositories without a wave's budget, hands itself
  // on with them before any batch. In a folder of several, the hop of a typed run keeps its probe; one checkout hands
  // on its concurrency alone, as it always did.
  const waveOnly = repos !== null;
  if ((parallel > 1 && input.concurrency === undefined) || (waveOnly && !flag(input.wave))) {
    return answer([...lines, waveOnly ? runGoesOnInWorktrees(code, parallel) : runGoesOn(code, parallel)], {
      crew: "dev-batches",
      input: { concurrency: parallel, ...(waveOnly ? { wave: true, ...(typeof input.code === "string" ? { probe: true } : {}) } : {}) },
    });
  }
  const nodes = batchNodes(dev);
  const order = waveOrder(nodes);
  const now = (): Date => deps.clock();
  const logPath = batchesLogPath(code);
  let logText: string | null = null;
  try {
    logText = await deps.files.read(logPath);
  } catch {
    logText = null;
  }
  const book = new LogBook(logPath, code, logText);
  // A batch the log has merged is done, even when its sheet could not be marked: never launched again.
  for (const n of nodes) if (!n.done && lastEntryOf(book.entries(), n.id)?.event === "merged") n.done = true;
  const logShown = workspaceRelative(logPath);
  const finish = async (out: string[], next?: BatchesAnswer["next"]): Promise<string> => {
    const failed = await book.save(deps.files);
    if (failed === null) return answer(out, next);
    // Without its log the run cannot tell a batch it launched: nothing is launched.
    return answer(next === undefined ? [...out, failed] : [...out, failed, logUnwritableThen(code)]);
  };

  // What the chain's dev-implement is handed for a batch: the run's context, its open steps, and what is `extra`.
  const launchInput = (batch: string, extra: Record<string, unknown> = {}, added = 0): Record<string, unknown> => {
    const steps = (dev.sheets.find((s) => s.batch === batch)?.sheet.steps ?? [])
      .filter((s) => s.tdd !== null && !(s.tdd.red && s.tdd.green && s.tdd.cost)).length + added;
    return {
      batch, plan: code, hooks: context.hooks, effort: context.effort,
      // No github tool for a batch: its close never opens a pull request (dev.prAuto included); the plan's does.
      permissionMode: context.permissionMode, permissionRules: context.permissionRules, githubTool: false,
      ...(context.memoryRecall === false ? { memoryRecall: false } : {}),
      ...(steps > 0 ? { steps } : {}),
      ...extra,
    };
  };

  // 3. What came of the batches the log leaves launched: a batch done since is logged returned and merged;
  //    back from the chain, a batch not done is a stop (a human decides); typed, only a GAPS audit is logged.
  const after = strings(input.after).slice(-AFTER_LINES);
  const committed = isCommitHash(input.committed) ? input.committed : undefined;
  // A parallel run leaves no launched batch to a chain: its wave picks up what the log leaves open (run-wave.ts).
  for (const node of parallel > 1 ? [] : nodes) {
    const last = lastEntryOf(book.entries(), node.id);
    if (last === undefined || !OPENING.has(last.event)) continue;
    if (node.done) {
      // The close names the batch's commit; a batch closed by hand is read at its repository's HEAD.
      const head = committed === undefined ? await runGit(shellOf(node.id), GIT_HEAD_COMMAND) : null;
      const hash = committed ?? (head !== null && head.exitCode === 0 ? head.stdout.trim() : HASH_NOT_READ);
      book.add(eventLine(now(), node.id, "returned", "VALID"));
      book.add(eventLine(now(), node.id, "merged", hash));
      lines.push(doneAndCommitted(node.id));
      continue;
    }
    // Typed, not back from the chain: a hop refused at the chain's depth (or a killed run) lost the batch's answer.
    // An audit written since the launch says what came of it, as that answer would have; with none, it is relaunched.
    if (input.after === undefined && auditsOf(dev, node.id) <= auditsAtLaunch(last.detail)) continue;
    // Committed, but its sheet or the plan could not be marked done: the commit stands, the marking is the human's.
    if (committed !== undefined) {
      book.add(eventLine(now(), node.id, "returned", "VALID"));
      book.add(eventLine(now(), node.id, "merged", committed));
      node.done = true;
      lines.push(`✓ ${node.id} committed (${committed})`, notMarkedDone(node.id));
      continue;
    }
    const stop = stopOf(dev, node.id, after, auditsAtLaunch(last.detail));
    // Typed while its chain may still close the batch: an audit since the launch that says VALID is not a stop - the
    // chain's answer, coming back, would find the batch stopped. Nothing is logged; the close is the way out when
    // the chain is gone (its commit then marks the batch done). An audit with no verdict yet is logged as a stop,
    // as before: a dead chain never answers, and the stop is what lets a human decide.
    if (input.after === undefined && latestVerdict(dev, node.id) === "VALID") {
      return finish([
        ...lines,
        validNotCommitted(node.id),
        waitForChain(closeCommand(code, node.id), code),
      ]);
    }
    book.add(eventLine(now(), node.id, stop.event, stop.detail));
    // A GAPS verdict the audit just wrote relaunches the batch by itself, the Blocking and Major rows of that verdict
    // as the correction (none after an audit the budget stopped: its resume runs), until the third round in GAPS.
    let rounds: number | null = null;
    if (stop.detail === "GAPS" && latestVerdict(dev, node.id) === "GAPS") {
      const text = await verdictText(deps.files, ctx.work.vfsPath, dev, node.id);
      rounds = text === null ? null : gapsRoundsOf(text);
      if (text !== null && rounds !== null && nextBatchHop({ after: "audit", verdict: "GAPS", gapsRounds: rounds }).to === "correction") {
        const finding = gapsFinding(text);
        book.add(eventLine(now(), node.id, "relaunched", gapsRelaunchDetail(rounds + 1, auditsOf(dev, node.id), finding)));
        return finish(
          [
            ...lines, `${node.id} returned GAPS`,
            relaunchedRound(node.id, rounds + 1, GAPS_ROUNDS_MAX) +
              (finding === undefined ? resumeAudit(code, node.id) : correctionCommand(code, node.id, finding)),
          ],
          { crew: "dev-implement", input: launchInput(node.id, finding === undefined ? {} : { correction: finding }, finding === undefined ? 0 : 1) },
        );
      }
    }
    return finish([
      ...lines, `${node.id} ${stop.event} ${stop.detail}`,
      stop.detail === "GAPS"
        // The audit's own `/dev-batches <code> <batch> — correction: …` line fixes the batch; its close commits without a
        // push while this run is in progress (run-dev-implement.ts).
        ? humanDecidesCorrection(rounds, correctionCommand(code, node.id, "<finding>"), code)
        : stop.detail.startsWith(CLOSE_STOP)
        // The audit said VALID: what is left is the close, not a new run of the batch.
        ? humanDecidesClose(closeCommand(code, node.id), code)
        : humanDecidesAgain(code, node.id),
    ]);
  }

  // 4. Every batch done: the close of the plan, once.
  const next = order.ok ? nextBatch(order.order, nodes) : null;
  if (order.ok && next === null) {
    if (book.closed()) {
      await writeRecord({ code: null });
      return finish([...lines, everyBatchDone(code, logShown)]);
    }
    const opener = context.githubTool ? deps.openerFor?.(context) : undefined;
    const rules = parseSessionRules(context.permissionRules);
    const all = everyDone(order.order, mergedOf(book.entries()));
    let close: PlanClose;
    if (repos === null) {
      close = await closePlan(
        { files: deps.files, shell: deps.shell, config: deps.config, opener },
        { code, dev, pack: ctx.pack?.pack ?? null, work: ctx.work, merged: all, pr, rules },
      );
    } else {
      // A batch with no repository, or one the folder does not hold, belongs to no repository's close: closing the run
      // without it would leave its commits unpushed.
      if (repoProblems.length > 0) return finish([...lines, closeRepositoriesBlocked(repoProblems, code)]);
      // One push and one pull request per repository the plan changed, each with its own pack. A repository an earlier
      // close of this run already closed is not pushed nor handed over again: the record keeps it until the run closes.
      close = { closed: true, lines: [] };
      const closedNow = [...closedBefore];
      for (const root of reposOf(order.order)) {
        if (closedBefore.includes(root.name)) {
          close.lines.push(repositoryHead(root.name), `  ${CLOSED_BY_EARLIER_RUN}`);
          continue;
        }
        // The repository's own pack, else the opened folder's, as the work branch was made (step 7).
        const pack = (await findRepoPack(deps.files, root)).found?.pack ?? ctx.pack?.pack ?? null;
        const one = await closePlan(
          { files: deps.files, shell: rootedShell(deps.shell, root), config: deps.config, opener },
          { code, dev, pack, work: ctx.work, merged: all.filter((m) => rootOf(m.batch).name === root.name), pr, rules, repository: root.name },
        );
        close.lines.push(repositoryHead(root.name), ...one.lines.map((l) => `  ${l}`));
        if (one.closed) closedNow.push(root.name);
        else close.closed = false;
      }
      if (!close.closed && closedNow.length > closedBefore.length) await writeRecord({ code, pr, context, closedRepositories: closedNow });
    }
    lines.push(...close.lines);
    if (close.closed) {
      book.add(closedLine(now()));
      await writeRecord({ code: null });
      lines.push(everyBatchDoneArrow(code, logShown));
    }
    return finish(lines);
  }

  // 5. Preflight.
  const plan = dev.plan;
  const sheetOf = (batch: string) => dev.sheets.find((s) => s.batch === batch);
  const pre = await preflight({ shell: deps.shell }, {
    planShown: plan === null ? null : `${dev.shown}/${plan.name}`,
    problems: [...dev.warnings, ...repoProblems],
    batches: nodes.length,
    missingSheets: nodes.filter((n) => !n.done && sheetOf(n.id) === undefined).map((n) => n.id),
    order,
    workFolder: ctx.work.folder,
    ...(repos === null ? {} : {
      repositories: reposOf(nodes.filter((n) => !n.done).map((n) => n.id)).map((r) => ({ name: r.name, shell: rootedShell(deps.shell, r) })),
    }),
  });
  lines.push(...pre.lines);
  if (!pre.ok || next === null || plan === null) {
    return finish([...lines, preflightBlocked(code)]);
  }

  // 6. The review of a batch whose dependencies just closed, before its first launch: the next batch, or each of
  //    the wave a parallel run launches.
  const wave = parallel > 1 ? await nextWave(deps.files, dev, nodes, ctx.work.vfsPath, parallel) : [next];
  if (wave.length === 0) return finish([...lines, wavesUnreadable(code)]);
  // The Major rows of each review, handed to that batch's first launch as `stale:` lines.
  const stale: Record<string, string[]> = {};
  // The language of the reviews' questions and evidence (answer.language), read once for the wave.
  const language = await readLanguage(deps.config);
  for (const id of wave) {
    const node = nodes.find((n) => n.id === id)!;
    if (!reviewPending(book.entries(), id) || node.dependsOn.length === 0) continue;
    const sheet = sheetOf(id)!;
    // A review that cannot run closes the gate: the batch is not launched, and the next run reviews it again.
    const notRun = (reason: string): Promise<string> => {
      book.add(eventLine(now(), id, "stopped", `${REVIEW_NOT_RUN} (${reason})`));
      return finish([...lines, batchReviewNotRun(id, reason, code)]);
    };
    const reviewer = deps.reviewerFor?.(context);
    if (reviewer === undefined) return notRun(NO_REVIEWER);
    const merged = mergedOf(book.entries());
    const outcome = await runSubAgent(reviewer, {
      charter: NEXT_BATCH_REVIEWER_CHARTER,
      tools: charterCatalogue(NEXT_BATCH_REVIEWER_CHARTER),
      system: reviewSystem("next-batch"),
      brief: buildReviewBrief({
        mode: "next-batch", folder: dev.shown, files: [`${dev.shown}/${sheet.name}`], source: `${dev.shown}/${plan.name}`,
        inventory: await closedInventory(batchGit, merged, node.dependsOn), targets: [id], language,
        carried: await reviewMaterial(deps, batchGit, ctx.work.vfsPath, dev, sheet.name, plan.name, merged, node.dependsOn),
        projectFiles: (await listProjectFiles(shellOf(id), ctx.work.folder)).map((p) => openedPath(batchGit, id, p)),
      }),
      schema: REVIEW_ANSWER_SCHEMA,
      answerPrompt: (reply, problems) => buildReviewAnswerPrompt(reply, problems, [id], language),
      ...reviewChecks([id]),
    }, deps.route);
    if (!outcome.ok) return notRun(`${outcome.reason}: ${outcome.problems[0] ?? "no detail"}`);
    const rows = outcome.value.rows;
    const blocking = rows.filter((r) => r.severity === "Blocking");
    lines.push(rows.length === 0
      ? `review of ${id}: CLEAR`
      : reviewGaps(id, blocking.length, rows.length - blocking.length));
    lines.push(...rows.map((r) => `  ${r.severity} — ${r.question} (${r.evidence})`));
    const majors = rows.filter((r) => r.severity === "Major").map((r) => `stale: ${r.question} — ${r.evidence}`);
    if (majors.length > 0) stale[id] = majors;
    if (blocking.length > 0) {
      book.add(eventLine(now(), id, "stopped", `BLOCKED — review: ${blocking.length} Blocking`));
      return finish([
        ...lines,
        settleBlocking(id, `${dev.shown}/${sheet.name}`, code),
      ]);
    }
  }

  // 7. The work branch, then the launch.
  // In a folder of several repositories, each repository of the wave, on the branch its own pack asks for.
  const checkouts = repos === null ? [WORKSPACE_ROOT] : reposOf(wave);
  for (const root of checkouts) {
    const pattern = root.name === "" ? ctx.pack?.pack.contrib.branch : (await findRepoPack(deps.files, root)).found?.pack.contrib.branch ?? ctx.pack?.pack.contrib.branch;
    const repository = root.name === "" ? undefined : root.name;
    const branch = await ensureWorkBranch(rootedShell(deps.shell, root), pattern, code);
    if (!branch.ok) return finish([...lines, branchBlocked(branch.line, code, repository)]);
    if (branch.line !== null) lines.push(inRepository(branch.line, repository));
  }
  // A batch of a folder of several runs under a worktree of its repository, even one at a time: no typed
  // /dev-implement runs on the parent.
  if (parallel > 1 || repos !== null) {
    const memory = await readMemoryDir(deps.config);
    const steps = (id: string): number | undefined => {
      const open = sheetOf(id)?.sheet.steps.filter((s) => s.tdd !== null && !(s.tdd.red && s.tdd.green && s.tdd.cost)).length ?? 0;
      return open > 0 ? open : undefined;
    };
    // Each repository's work branch is read before any batch runs: one on no branch stops the wave whole.
    const groups: Array<{ root: CheckoutRoot; shell: Pick<Shell, "run">; wave: string[]; workBranch: string }> = [];
    for (const root of checkouts) {
      const shell = rootedShell(deps.shell, root);
      const current = await runGit(shell, GIT_CURRENT_BRANCH_COMMAND);
      const workBranch = current.exitCode === 0 ? current.stdout.trim() : "";
      if (workBranch === "") return finish([...lines, detachedHead(code, root.name === "" ? undefined : root.name)]);
      groups.push({ root, shell, wave: repos === null ? wave : wave.filter((id) => rootOf(id).name === root.name), workBranch });
    }
    // The repositories' groups run at once (the wave's budget covers one batch's wall time, and the wave holds at most
    // `parallel` batches in all); their lines then come in the repositories' order, and a refusal before a stop.
    const serial = serialQueue();
    const ran: WaveResult[] = await Promise.all(groups.map((g) => runWave({
      code, concurrency: Math.max(parallel, 1), wave: g.wave, workBranch: g.workBranch,
      ...(g.root.name === "" ? {} : { repository: g.root.vfs }), work: ctx.work.folder, memoryDir: memory.dir, clock: now,
      // The first wave of a typed run proves git works under a worktree root before any batch (L8P-D11).
      probe: typeof input.code === "string" || flag(input.probe),
      sheets: Object.fromEntries(dev.sheets.map((s) => [s.batch, s.name])),
      audits: (id) => auditsOf(dev, id), steps, stale, book: { add: (l) => book.add(l), entries: () => book.entries(), save: () => book.save(deps.files) },
    }, {
      files: deps.files, shell: g.shell, serial,
      runBatch: (run) => deps.runBatch!(run, context),
      ...(deps.probe !== undefined ? { probe: deps.probe } : {}),
      ...(deps.afterGaps !== undefined ? { afterGaps: (vfsPath: string) => deps.afterGaps!({ folder: ctx.work.folder, vfsPath }) } : {}),
    })));
    for (const one of ran) lines.push(...one.lines);
    if (ran.some((one) => one.refused)) return finish(lines);
    if (ran.some((one) => one.stopped)) return finish([...lines, humanDecidesStops(code, parallel)]);
    return finish([...lines, nextWaveFollows(code, parallel)], { crew: "dev-batches", input: { concurrency: parallel, ...(repos === null ? {} : { wave: true }) } });
  }
  // A batch a parallel run stopped keeps its code, sheet and verdict in its worktree: run here, it would start over.
  const kept = worktreePlace(batchWorktreeName(code, next));
  if (kept !== null && (await listOrNone(deps.files, `${WORKSPACE}/.orkeon/worktrees`)).includes(kept.name)) {
    return finish([
      ...lines,
      keptByParallelRun(next, kept.path, code),
    ]);
  }
  const entry = lastEntryOf(book.entries(), next);
  const relaunch = entry !== undefined;
  book.add(eventLine(now(), next, relaunch ? "relaunched" : "launched", `${AUDITS_DETAIL} ${auditsOf(dev, next)}`));
  const position = order.ok ? order.order.indexOf(next) + 1 : 0;
  return finish(
    [...lines, launchLine(next, relaunch ? "relaunched" : "launched", position, nodes.length, code)],
    { crew: "dev-implement", input: launchInput(next, (stale[next] ?? []).length > 0 ? { stale: stale[next] } : {}) },
  );
}
