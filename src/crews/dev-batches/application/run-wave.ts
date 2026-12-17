// One wave of a parallel /dev-batches (`--concurrency n`, n from 2; temp/26 L8P-D1): the batches of the wave, at
// most n, each on its own worktree `.orkeon/worktrees/<code>-F<n>` and branch `batches/<code>/F<n>`, made from the
// work branch or reused when a killed run left it. The first wave's probe proves git works under a worktree as a
// working root (Orkeon/orkeon#188); every worktree is seeded (seed-harvest.ts); the launches are logged and written;
// then `runBatch`, the crew's (a batch agent under the worktree, its implement, audit and close), runs them all at
// once. Once all have settled the driver, only writer of the main checkout, takes them in id order: a VALID batch is
// merged by fast-forward (rebased in its worktree when needed), its files harvested, its batch marked done in the
// global plan, its worktree removed; a GAPS or BLOCKED one is logged and keeps its worktree, its sheet, verdict and
// code there alone - the main checkout never claims work whose code it lacks - and the run stops there (a human
// decides) - a neighbour still running is never stopped (L8P-D9). A GAPS verdict is first relaunched at once in its
// worktree, the verdict's Blocking and Major rows as the correction, until the third audit round in GAPS since the last
// VALID (GAPS_ROUNDS_MAX); that one stops. Typed again with its concurrency, the run relaunches a stopped batch in that
// worktree, a GAPS verdict's correction carried by the log.
import type { Files, Shell } from "../../../shared/application/ports.ts";
import { gitReason, runGit } from "../../../shared/application/git/commit-files.ts";
import { createBatchWorktree, mergeValidBatch, removeBatchWorktree } from "../../../shared/application/git/batch-worktree.ts";
import { concurrencyGitRefusal } from "../../../shared/domain/dev/batches-concurrency.ts";
import type { BatchesLogEntry } from "../../../shared/domain/dev/batches-state.ts";
import { parseBatchSheet } from "../../../shared/domain/dev/plan-format.ts";
import { nextBatchHop } from "../../../shared/domain/dev/batch-hop.ts";
import { auditNamedBy, parseChainAnswer } from "../../../shared/domain/dev/chain-answers.ts";
import type { BatchAudit, ChainAnswer } from "../../../shared/domain/dev/chain-answers.ts";
import {
  batchBranch, batchWorktreeName, gitBranchExists, gitCommitsNotIn, gitIsIgnored, gitIsIgnoredFolder, gitIsMergedInto, gitWorktreeHead,
  repositoryName, worktreePlace,
} from "../../../shared/domain/git/worktree.ts";
import type { WorktreePlace } from "../../../shared/domain/git/worktree.ts";
import { shellQuote } from "../../../shared/domain/git/close.ts";
import { markPlanBatchDone } from "../../dev-implement/domain/sheet-edits.ts";
import { eventLine, lastEntryOf } from "../domain/batches-log.ts";
import { auditsDetail } from "../domain/markers.ts";
import { harvestBatch, optionalSources, seedWorktree } from "./seed-harvest.ts";
import type { SeedSnapshot, SeedTarget } from "./seed-harvest.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import {
  BATCH_ANSWERED_NOTHING, HASH_NOT_READ, IT_ANSWERED_NOTHING, LOG_UNWRITABLE, NO_CORRECTION_RESUMES, batchAgentAnswered, branchNotOnWorktree,
  budgetStop, closeStop, doneBeforeStop, gapsRoundsHuman, launchedIn, logUnwritableNotRelaunched, notSeededNotIgnored, stoppedNoVerdict,
  notAWorktreeName, planNotMarked, relaunchedAfterGaps, stateNotIgnored, workNotIgnoredIn, stayInWorktree, worktreeGitFailsIn, worktreeKept,
  worktreeShown,
} from "./messages.ts";
import { worktreeCreated as worktreeMade } from "../../../shared/application/git/messages.ts";
import {
  GAPS_ROUNDS_MAX, gapsFinding, gapsRoundsOf, isNextStepLine, parseVerdictFile,
} from "../../../shared/domain/dev/verdict-format.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";

/** What the crew's batch agent is run with. */
export interface BatchRun {
  /** The work code: the plan its chain runs. */
  code: string;
  batch: string;
  /** The worktree's name, `<code>-F<n>`. */
  name: string;
  /** The agent's working root, `/workspace/.orkeon/worktrees/<name>`. */
  root: string;
  branch: string;
  /** The open steps of its sheet; absent, every step. */
  steps?: number;
  /** The finding of the GAPS verdict it returned last (the log's), appended to its sheet as a step first. */
  correction?: string;
  /** The `stale:` lines of its review's Major rows, on its first launch only: they end its RED and GREEN prompts. */
  stale?: readonly string[];
}

/** What a batch agent answers. */
export interface BatchOutcome {
  batch: string;
  verdict: "VALID" | "GAPS" | "BLOCKED" | null;
  /** The close's commit, on a VALID batch. */
  hash?: string;
  lines: string[];
  /** The tool calls it made. */
  spent: number;
  /** On GAPS, the finding its audit names for the correction. */
  correction?: string;
}

/** The outcome a batch agent answered (its JSON, for this batch); its text as the lines of a BLOCKED one otherwise. */
export function outcomeOf(batch: string, answered: unknown): BatchOutcome {
  const text = typeof answered === "string" ? answered : JSON.stringify(answered);
  try {
    const value = JSON.parse(text) as BatchOutcome;
    if (value !== null && value.batch === batch && Array.isArray(value.lines)) return value;
  } catch {
    // Not the chain's JSON.
  }
  return { batch, verdict: "BLOCKED", lines: [batchAgentAnswered(text.split("\n")[0])], spent: 0 };
}

export interface WaveDeps {
  files: Pick<Files, "read" | "write" | "list">;
  shell: Pick<Shell, "run">;
  /** Runs one batch under its worktree, the crew's. */
  runBatch(run: BatchRun): Promise<BatchOutcome>;
  /** git's top as an agent under `root` sees it (`git rev-parse --show-toplevel`); throws when the root is refused. */
  probe?(root: string): Promise<{ exitCode: number; top: string }>;
  /** After a GAPS verdict, over the work folder of the batch's worktree (`vfsPath`), where its verdict stays: the
   *  mistakes harvested, its lines. */
  afterGaps?(vfsPath: string): Promise<string[]>;
  /** Runs a change of the plan file the groups of a wave share, one after the other: the repositories of a folder of
   *  several run their waves at once, and a read-then-write of the plan by two would lose a mark (serialQueue()). */
  serial?<T>(task: () => Promise<T>): Promise<T>;
}

/** A queue running each task given after the one before has settled: the plan's marks of concurrent groups. */
export function serialQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const next = tail.then(task, task);
    tail = next.catch(() => undefined);
    return next;
  };
}

/** The driver's log, appended in memory and written by `save` (the line saying it could not, else null). */
export interface WaveLog {
  add(line: string): void;
  entries(): readonly BatchesLogEntry[];
  save(): Promise<string | null>;
}

export interface WaveRequest {
  code: string;
  concurrency: number;
  /** The batches of the wave, in id order, at most `concurrency`. */
  wave: readonly string[];
  /** In a folder of several repositories, the VFS path of the one every batch of this wave changes: the shell runs
   *  there, and the worktrees sit under its `.orkeon/worktrees` (ADR 0054). Absent: /workspace. */
  repository?: string;
  workBranch: string;
  /** The work folder and memory.dir, relative to the checkout. */
  work: string;
  memoryDir: string;
  /** The clock each logged event reads: a wave runs for minutes. */
  clock(): Date;
  /** True for the run's first wave: the probe runs before any launch. */
  probe: boolean;
  /** Each batch's sheet file name. */
  sheets: Readonly<Record<string, string>>;
  /** The audits of a batch's verdict file now (the launch's detail). */
  audits(batch: string): number;
  steps(batch: string): number | undefined;
  /** The `stale:` lines the review of each batch left (its Major rows), handed to its first launch. */
  stale?: Readonly<Record<string, readonly string[]>>;
  book: WaveLog;
}

/** `refused`: stopped before any batch ran, the last line saying why. */
export interface WaveResult { lines: string[]; stopped: boolean; refused?: true }

interface Slot {
  batch: string; place: WorktreePlace; branch: string; made: boolean; reopened: boolean; done: boolean;
  snapshot?: SeedSnapshot; correction?: string; stale?: readonly string[];
  /** The lines of its GAPS rounds relaunched within the wave, said before its outcome. */
  said: string[];
  /** The batch's verdict file in its worktree after its last GAPS, null when it could not be read. */
  verdict?: string | null;
}

const stop = (lines: string[], line: string): WaveResult => ({ lines: [...lines, line], stopped: true, refused: true });

/** The name of the wave's repository in a folder of several; undefined in one checkout. */
const repoOf = (req: Pick<WaveRequest, "repository">): string | undefined =>
  req.repository === undefined ? undefined : repositoryName(req.repository);

/** The line naming a kept worktree: a suite run on the main checkout may glob into it. */
function keptLine(req: Pick<WaveRequest, "repository">, place: WorktreePlace): string {
  return worktreeKept(place.path, repoOf(req));
}

/** The line saying where a stopped batch is and the exact command that relaunches it there. */
function resumeLine(req: Pick<WaveRequest, "code" | "concurrency" | "repository">, batch: string, place: WorktreePlace, correction?: string): string {
  return stayInWorktree(batch, place.path, req.code, req.concurrency, correction, repoOf(req));
}

/** A worktree's path as typed from the opened folder. */
const shownOf = (req: Pick<WaveRequest, "repository">, place: WorktreePlace): string => worktreeShown(place.path, repoOf(req));

const CORRECTION = /— correction: (.+)$/;
/** The correction a log entry `returned GAPS — correction: <finding>` carries. */
const correctionOf = (detail: string): string | undefined =>
  detail.startsWith("GAPS") ? CORRECTION.exec(detail)?.[1]?.trim() : undefined;

/** The worktree of a batch: made, or reused when its branch exists with the worktree on it. */
async function placeOf(shell: Pick<Shell, "run">, req: WaveRequest, batch: string): Promise<{ ok: true; slot: Slot } | { ok: false; line: string }> {
  const name = batchWorktreeName(req.code, batch);
  const branch = batchBranch(req.code, batch);
  const place = worktreePlace(name, req.repository);
  if (place === null) return { ok: false, line: notAWorktreeName(name) };
  const entries = req.book.entries();
  const last = lastEntryOf(entries, batch);
  const reopened = last !== undefined;
  const correction = last?.event === "returned" ? correctionOf(last.detail) : undefined;
  // The stale lines go to the batch's first launch only: a relaunch (from the log or after a GAPS) carries none, the
  // first implementation already saw them.
  const launchedBefore = entries.some((e) => e.batch === batch && (e.event === "launched" || e.event === "relaunched"));
  const stale = launchedBefore ? undefined : req.stale?.[batch];
  const extra = { said: [], ...(correction === undefined ? {} : { correction }), ...(stale === undefined || stale.length === 0 ? {} : { stale }) };
  if ((await runGit(shell, gitBranchExists(branch))).exitCode !== 0) {
    const made = await createBatchWorktree(shell, { name, branch, base: req.workBranch, shown: shownOf(req, place) });
    return made.ok ? { ok: true, slot: { batch, place, branch, made: true, reopened, done: false, ...extra } } : { ok: false, line: made.line };
  }
  const head = await runGit(shell, gitWorktreeHead(place.path));
  if (head.exitCode !== 0 || head.stdout.trim() !== `refs/heads/${branch}`) {
    return { ok: false, line: branchNotOnWorktree(branch, shownOf(req, place), head.exitCode === 0 ? head.stdout.trim() : gitReason(head)) };
  }
  return { ok: true, slot: { batch, place, branch, made: false, reopened: true, done: false, ...extra } };
}

/** A reused worktree whose sheet is done and whose branch holds the close's commit, merged or not yet (a run killed
 *  between its merge and its removal): merged, harvested and removed without a run. */
/** The main checkout's global plan with a merged batch marked done: the plan never comes back from a worktree
 *  (seed-harvest.ts), so the driver marks it, as the close of a one-at-a-time run does beside the sheet. */
const serialOf = (deps: Pick<WaveDeps, "serial">) => <T>(task: () => Promise<T>): Promise<T> =>
  deps.serial === undefined ? task() : deps.serial(task);

async function markPlanDone(files: Pick<Files, "read" | "write">, req: WaveRequest, batch: string): Promise<string[]> {
  const sheet = req.sheets[batch];
  if (sheet === undefined) return [];
  const name = sheet.replace(/-F\d+\.md$/, ".md");
  const path = `${WORKSPACE}/${req.work}/${req.code}/${name}`;
  try {
    const plan = await files.read(path);
    const marked = markPlanBatchDone(plan, batch, req.clock().toISOString().slice(0, 10));
    if (marked !== plan) await files.write(path, marked);
    return [];
  } catch (e) {
    return [planNotMarked(name, batch, firstLineOf(e))];
  }
}

async function closedBefore(deps: WaveDeps, req: WaveRequest, slot: Slot): Promise<boolean> {
  const sheet = req.sheets[slot.batch];
  if (slot.made || sheet === undefined) return false;
  try {
    const text = await deps.files.read(`${slot.place.root}/${req.work}/${req.code}/${sheet}`);
    if (parseBatchSheet(text).doneDate === undefined) return false;
  } catch {
    return false;
  }
  const ahead = await runGit(deps.shell, gitCommitsNotIn(slot.branch, req.workBranch));
  if (ahead.exitCode === 0 && Number(ahead.stdout.trim()) > 0) return true;
  return (await runGit(deps.shell, gitIsMergedInto(slot.branch, req.workBranch))).exitCode === 0;
}

/** The probe's refusal, null when git answers under the worktree with the worktree as its top. */
async function probeRefusal(deps: WaveDeps, req: WaveRequest, place: WorktreePlace): Promise<string | null> {
  if (!req.probe || deps.probe === undefined) return null;
  try {
    const seen = await deps.probe(place.root);
    if (seen.exitCode === 0 && seen.top.trim() === place.root) return null;
  } catch (e) {
    return `BLOCKED — ${firstLineOf(e)}`;
  }
  const repository = repoOf(req);
  return repository === undefined ? `BLOCKED — ${concurrencyGitRefusal(req.concurrency)}` : worktreeGitFailsIn(repository);
}

/** The verdict file a batch's audit wrote in its worktree, named after its sheet; null when it cannot be read. */
async function worktreeVerdict(files: Pick<Files, "read">, req: WaveRequest, slot: Slot): Promise<string | null> {
  const sheet = req.sheets[slot.batch];
  if (sheet === undefined) return null;
  try {
    return await files.read(`${slot.place.root}/${req.work}/${req.code}/${sheet.replace(/-PLAN-(F\d+)\.md$/, "-VERIFY-$1.md")}`);
  } catch {
    return null;
  }
}

/** The stop's detail of a batch that ended neither VALID nor GAPS. */
function blockedDetail(outcome: BatchOutcome): string {
  const said = outcome.lines.map((l) => l.trim()).find((l) => /^(stopped )?BLOCKED\b/.test(l));
  if (said !== undefined) return `BLOCKED — ${said.replace(/^(stopped )?BLOCKED\s*—?\s*/, "")}`;
  const first = outcome.lines.map((l) => l.trim()).find((l) => l !== "");
  return `BLOCKED — ${first ?? BATCH_ANSWERED_NOTHING}`;
}

export async function runWave(req: WaveRequest, deps: WaveDeps): Promise<WaveResult> {
  const lines: string[] = [];
  const slots: Slot[] = [];
  const repository = repoOf(req);
  const unseeded: string[] = [];
  const target = (slot: Slot): SeedTarget => ({
    place: slot.place, work: req.work, code: req.code, memoryDir: req.memoryDir, batch: slot.batch,
    ...(req.repository === undefined ? {} : { repository: req.repository }),
    ...(unseeded.length === 0 ? {} : { unseeded }),
  });

  // 0. The dev state a worktree is seeded with must be ignored by git, or no worktree could be removed clean. A path
  //    under it is asked: in a repository of a folder of several the folder itself does not exist, and git matches a
  //    dir-only pattern (`.orkeon/`) only against a path under it there.
  const state = `.orkeon/dev/${req.code}`;
  if (req.wave.length > 0 && (await runGit(deps.shell, gitIsIgnoredFolder(state))).exitCode !== 0) {
    return stop(lines, stateNotIgnored(state, repository));
  }
  if (repository !== undefined && req.wave.length > 0) {
    // In a repository of a folder of several, the work folder is seeded into its worktree too (ADR 0054).
    if ((await runGit(deps.shell, gitIsIgnoredFolder(`${req.work}/${req.code}`))).exitCode !== 0) {
      return stop(lines, workNotIgnoredIn(req.work, repository));
    }
    // The config, the session's settings and the memory are the opened folder's, not the repository's: one git does
    // not ignore there would leave the worktree dirty and its removal refused. They are left out of the seed rather
    // than the wave refused - the batch's chain runs without them (its mode, rules, hooks and effort come from the
    // driver's launch, its work folder and dev state are seeded) - and the line names the exclude line that seeds them.
    for (const source of optionalSources(req.memoryDir)) {
      const asked = source === req.memoryDir ? gitIsIgnoredFolder(source) : gitIsIgnored(source);
      if ((await runGit(deps.shell, asked)).exitCode === 0) continue;
      unseeded.push(source);
      lines.push(notSeededNotIgnored(source, repository));
    }
  }

  // 1. The worktrees, made or reused; the probe under the first one.
  for (const batch of req.wave) {
    const placed = await placeOf(deps.shell, req, batch);
    if (!placed.ok) return stop(lines, `BLOCKED — worktree: ${placed.line}`);
    slots.push(placed.slot);
    if (placed.slot.made) lines.push(worktreeMade(shownOf(req, placed.slot.place), placed.slot.branch, req.workBranch));
  }
  const refused = slots.length === 0 ? null : await probeRefusal(deps, req, slots[0].place);
  if (refused !== null) {
    for (const slot of slots.filter((s) => s.made)) {
      const removed = await removeBatchWorktree(deps.shell, { name: slot.place.name, branch: slot.branch, into: req.workBranch, shown: shownOf(req, slot.place) });
      if (!removed.ok) lines.push(`⚠ ${removed.line}`);
    }
    return stop(lines, refused);
  }

  // 2. Seeded, then the launches logged and written before any batch runs: a killed run finds them.
  for (const slot of slots) {
    slot.done = await closedBefore(deps, req, slot);
    if (slot.done) continue;
    const seeded = await seedWorktree(deps.files, target(slot), slot.made);
    if (!seeded.ok) return stop(lines, `BLOCKED — seed: ${seeded.line}`);
    slot.snapshot = seeded.snapshot;
  }
  const running = slots.filter((s) => !s.done);
  for (const slot of running) {
    const event = slot.reopened ? "relaunched" : "launched";
    req.book.add(eventLine(req.clock(), slot.batch, event, `${slot.place.name} ${auditsDetail(req.audits(slot.batch))}`));
    lines.push(launchedIn(slot.batch, event, shownOf(req, slot.place)));
  }
  for (const slot of slots.filter((s) => s.done)) lines.push(doneBeforeStop(slot.batch, shownOf(req, slot.place)));
  const unsaved = running.length === 0 ? null : await req.book.save();
  if (unsaved !== null) return stop([...lines, unsaved], LOG_UNWRITABLE);

  // 3. Every batch at once; a rejected run is a stop of its batch alone. A GAPS verdict whose audit rounds in GAPS
  //    are fewer than GAPS_ROUNDS_MAX runs the batch again at once in its worktree, the verdict's rows as the correction
  //    (none after an audit the budget stopped: its resume runs), logged returned then relaunched.
  const runSlot = async (slot: Slot): Promise<BatchOutcome> => {
    let correction = slot.correction;
    let stale = slot.stale;
    let steps = req.steps(slot.batch);
    for (let round = 0; ; round++) {
      const outcome = await deps.runBatch({
        code: req.code, batch: slot.batch, name: slot.place.name, root: slot.place.root, branch: slot.branch,
        ...(steps !== undefined ? { steps } : {}),
        ...(correction !== undefined ? { correction } : {}),
        ...(stale !== undefined ? { stale } : {}),
      });
      if (outcome.verdict !== "GAPS") return outcome;
      const text = await worktreeVerdict(deps.files, req, slot);
      slot.verdict = text;
      // Only a verdict this audit wrote last is relaunched: one the file does not end with is a human's to read.
      if (text === null || parseVerdictFile(text).sections.at(-1)?.verdict !== "GAPS") return outcome;
      const rounds = gapsRoundsOf(text);
      // The launches of this wave count too, should the file say fewer.
      if (nextBatchHop({ after: "audit", verdict: "GAPS", gapsRounds: Math.max(rounds, round) }).to !== "correction") {
        slot.said.push(gapsRoundsHuman(slot.batch, rounds));
        return outcome;
      }
      const finding = gapsFinding(text);
      const fix = finding === undefined ? "" : ` — correction: ${finding}`;
      req.book.add(eventLine(req.clock(), slot.batch, "returned", `GAPS${fix}`));
      req.book.add(eventLine(req.clock(), slot.batch, "relaunched", `${slot.place.name} ${auditsDetail(parseVerdictFile(text).sections.length)}, round ${rounds + 1}${fix}`));
      slot.said.push(relaunchedAfterGaps(slot.batch, shownOf(req, slot.place), rounds + 1, GAPS_ROUNDS_MAX) +
        (finding === undefined ? NO_CORRECTION_RESUMES : fix));
      if (deps.afterGaps !== undefined) slot.said.push(...await deps.afterGaps(`${slot.place.root}/${req.work}`));
      const unsaved = await req.book.save();
      if (unsaved !== null) {
        slot.said.push(unsaved, logUnwritableNotRelaunched(slot.batch));
        return outcome;
      }
      correction = finding;
      stale = undefined;
      steps = undefined;
    }
  };
  const settled = await Promise.allSettled(running.map(runSlot));
  const outcomes = new Map<string, BatchOutcome>();
  running.forEach((slot, i) => {
    const s = settled[i];
    outcomes.set(slot.batch, s.status === "fulfilled" ? s.value : { batch: slot.batch, verdict: "BLOCKED", lines: [`BLOCKED — ${firstLineOf(s.reason)}`], spent: 0 });
  });
  for (const slot of slots.filter((s) => s.done)) outcomes.set(slot.batch, { batch: slot.batch, verdict: "VALID", lines: [], spent: 0 });

  // 4. In id order: merged, harvested and removed; or logged and kept, nothing of it brought back.
  let stopped = false;
  for (const slot of slots) {
    const outcome = outcomes.get(slot.batch)!;
    lines.push(...slot.said);
    const harvest = async () => {
      const back = await harvestBatch(deps.files, target(slot), slot.snapshot);
      if (!back.ok) lines.push(back.line);
    };
    if (outcome.verdict === "VALID") {
      const merged = await mergeValidBatch(deps.shell, {
        batch: slot.batch, verdict: "VALID", branch: slot.branch, workBranch: req.workBranch, name: slot.place.name,
      });
      if (!merged.merged) {
        req.book.add(eventLine(req.clock(), slot.batch, "stopped", `BLOCKED — merge: ${merged.line}`));
        lines.push(`${slot.batch} stopped BLOCKED — merge: ${merged.line}`, keptLine(req, slot.place), resumeLine(req, slot.batch, slot.place));
        stopped = true;
        continue;
      }
      const tip = await runGit(deps.shell, `git rev-parse --verify ${shellQuote(`refs/heads/${slot.branch}`)}`);
      const hash = tip.exitCode === 0 && tip.stdout.trim() !== "" ? tip.stdout.trim() : outcome.hash ?? HASH_NOT_READ;
      req.book.add(eventLine(req.clock(), slot.batch, "returned", "VALID"));
      req.book.add(eventLine(req.clock(), slot.batch, "merged", hash));
      await harvest();
      lines.push(`✓ ${slot.batch} VALID, ${merged.line} (${hash})`, ...await serialOf(deps)(() => markPlanDone(deps.files, req, slot.batch)));
      const removed = await removeBatchWorktree(deps.shell, { name: slot.place.name, branch: slot.branch, into: req.workBranch, shown: shownOf(req, slot.place) });
      lines.push(removed.ok ? removed.line : `⚠ ${removed.line}`);
      continue;
    }
    stopped = true;
    if (outcome.verdict === "GAPS") {
      // The verdict's own rows, as a relaunch within the wave carries them; else the audit's correction line.
      const correction = ((slot.verdict ? gapsFinding(slot.verdict) : undefined) ?? outcome.correction)?.replace(/\s+/g, " ").trim();
      req.book.add(eventLine(req.clock(), slot.batch, "returned", correction === undefined ? "GAPS" : `GAPS — correction: ${correction}`));
      // The audit's own next step names the batch's correction on the main checkout, which lacks its code: left out.
      const said = outcome.lines.filter((l) => !isNextStepLine(l) && !/^\s*it appends the gap\b/.test(l));
      lines.push(`${slot.batch} returned GAPS`, ...said.slice(-3).map((l) => `  ${l}`));
      if (deps.afterGaps !== undefined) lines.push(...await deps.afterGaps(`${slot.place.root}/${req.work}`));
      lines.push(keptLine(req, slot.place), resumeLine(req, slot.batch, slot.place, correction));
    } else {
      const detail = blockedDetail(outcome);
      req.book.add(eventLine(req.clock(), slot.batch, "stopped", detail));
      lines.push(`${slot.batch} stopped ${detail}`, keptLine(req, slot.place), resumeLine(req, slot.batch, slot.place));
    }
  }
  return { lines, stopped };
}

/** What a batch agent's body runs, in its own agent and under its worktree: the crews' use cases, and its spend. */
export interface BatchChain {
  /** dev-implement's use case: its JSON answer. */
  implement(input: Record<string, unknown>): Promise<string>;
  /** dev-verify's, its audit inline in the batch agent (L8P-D2). */
  verify(input: Record<string, unknown>): Promise<BatchAudit>;
  /** The tool calls the batch made and the bound past which its callbacks deny them (L8P-D12). */
  spend: { limit: number; calls(): number; exhausted(): boolean };
}

/** An answer of dev-implement; a text that is not its JSON as lines. */
const parsed = (payload: string): ChainAnswer => parseChainAnswer(payload) ?? { lines: payload.split("\n") };

/**
 * The chain one batch runs in code, as the command's `completed` chains it for a sequential run: its steps
 * (dev-implement), its audit (dev-verify), and on VALID its close, committed on the batch's branch, never pushed.
 * A batch that spent its tool calls stops there.
 */
export async function runBatchChain(run: BatchRun, launch: Readonly<Record<string, unknown>>, chain: BatchChain): Promise<BatchOutcome> {
  const lines: string[] = [];
  const answer = (verdict: BatchOutcome["verdict"], extra: string[] = [], hash?: string): BatchOutcome =>
    ({ batch: run.batch, verdict, ...(hash === undefined ? {} : { hash }), lines: [...lines, ...extra], spent: chain.spend.calls() });
  const spent = (): boolean => chain.spend.exhausted();
  const outOfBudget = (): BatchOutcome => answer("BLOCKED", [budgetStop(chain.spend.limit)]);

  const implemented = parsed(await chain.implement({
    ...launch, batch: run.batch, ...(run.steps !== undefined ? { steps: run.steps } : {}),
    ...(run.correction !== undefined ? { correction: run.correction } : {}),
    ...(run.stale !== undefined && run.stale.length > 0 ? { stale: run.stale } : {}),
  }));
  lines.push(...implemented.lines);
  const afterSteps = nextBatchHop({ after: "steps", audit: auditNamedBy(implemented), spent: spent() });
  if (afterSteps.to === "budget") return outOfBudget();
  if (afterSteps.to !== "audit") return answer("BLOCKED");

  const audit = await chain.verify({ ...afterSteps.input });
  lines.push(...audit.text.split("\n"));
  const afterAudit = nextBatchHop({ after: "audit", verdict: audit.verdict ?? null, spent: spent() });
  if (afterAudit.to === "budget") return outOfBudget();
  if (audit.verdict === undefined) {
    const trimmed = audit.text.split("\n").map((l) => l.trim()).filter((l) => l !== "");
    const last = trimmed.at(-1) ?? IT_ANSWERED_NOTHING;
    // The gate's RED names only its own line: the checks that failed say why.
    const fails = trimmed.filter((l) => l.startsWith("FAIL ")).map((l) => l.slice(5));
    return answer("BLOCKED", [stoppedNoVerdict(last, fails)]);
  }
  // The rounds of GAPS are counted on the verdict file, by the wave (runSlot).
  if (afterAudit.to !== "close") return { ...answer("GAPS"), ...(audit.finding === undefined ? {} : { correction: audit.finding }) };

  const closed = parsed(await chain.implement({ ...launch, batch: run.batch, close: true, push: false }));
  lines.push(...closed.lines);
  const afterClose = nextBatchHop({ after: "close", committed: closed.hash !== undefined, spent: spent() });
  if (afterClose.to === "done") return answer("VALID", [], closed.hash);
  if (afterClose.to === "budget") return outOfBudget();
  const failed = closed.lines.map((l) => l.trim()).find((l) => l.startsWith("✗"));
  return answer("BLOCKED", [closeStop(failed?.replace(/^✗\s*/, ""))]);
}
