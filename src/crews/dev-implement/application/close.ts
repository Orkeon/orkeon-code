// The close of a batch the audit found VALID (`/dev-batches <code> F<n> --close`, or the chain
// after the audit): the last verdict of `<CODE>-VERIFY-F<n>.md` must be VALID, then the files the
// roles changed (touched.ts) are committed by name, pushed, and the pull request opened or handed
// over (shared/application/dev/close-batch.ts). Nothing is committed without that verdict. On the default
// branch, when the pack asks for a work branch, the close creates `<prefix>/<code>-f<n>` first. Once
// committed, the batch is marked done: the sheet's title and the global plan's batch (never committed,
// the work folder stays out of git).
import type { Files, Shell } from "../../../shared/application/ports.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import type { PullRequestOpener } from "../../../shared/application/git/commit-files.ts";
import { runGit } from "../../../shared/application/git/commit-files.ts";
import { closeBatch } from "../../../shared/application/dev/close-batch.ts";
import type { WorkFolder } from "../../../shared/application/dev/resolve-work-folder.ts";
import { auditCommand, closeCommand, lastVerdict, parseVerdictFile } from "../../../shared/domain/dev/verdict-format.ts";
import { parseBatchSheet } from "../../../shared/domain/dev/plan-format.ts";
import type { RepoPack } from "../../../shared/domain/dev/repo-pack.ts";
import {
  DEV_PR_AUTO_CONFIG_KEY, GIT_CURRENT_BRANCH_COMMAND, GIT_DEFAULT_BRANCH_COMMAND, parseDefaultBranch, shellQuote, workBranchFromPattern,
} from "../../../shared/domain/git/close.ts";
import type { PrSummary } from "../../../shared/domain/git/close.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { under } from "../domain/step-checks.ts";
import { openSteps, parseImplementSheet } from "../domain/step-section.ts";
import { markPlanBatchDone, markSheetDone } from "../domain/sheet-edits.ts";
import { verdictMarkOf } from "./touched.ts";
import type { LocatedSheet } from "./locate-sheet.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import { NO_CURRENT_BRANCH, branchExistsSwitchToIt, defaultBranchAsksWorkBranch, noBranchName, noFileRecorded, notAudited, notValid, planBatchMarkedDone, planNotFound, sheetMarkedDone, sheetNotMarkedDone, sheetUnreadableAtClose, switchFailed, tddBoxOpen, verdictNotRewritten } from "./messages.ts";
import { branchCreated } from "../../../shared/application/git/messages.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";

export interface CloseInput {
  pack: RepoPack;
  work: WorkFolder;
  located: LocatedSheet;
  batch: string;
  touched: string[];
  /** The verdict file's mark when the touched list was last written (touched.ts). */
  verdictMark: string | null;
  openPr: boolean;
  push: boolean;
  /** The session's rules at the launch (a deny on the push keeps the commit local). */
  rules?: readonly PermissionRule[];
  /** Today, `YYYY-MM-DD`: the date of the done marks. */
  today: string;
}

const LAYERS = ["domain", "application", "infrastructure", "tests"] as const;

/** The touched paths grouped by the pack's layout roots, the others last. */
export function layersOf(pack: RepoPack, touched: readonly string[]): PrSummary["layers"] {
  const left = new Set(touched);
  const out: PrSummary["layers"] = [];
  for (const layer of LAYERS) {
    const root = pack.layout[layer];
    if (!root) continue;
    const paths = [...left].filter((p) => under(p, root)).sort();
    paths.forEach((p) => left.delete(p));
    out.push({ layer, paths });
  }
  out.push({ layer: "other", paths: [...left].sort() });
  return out;
}

async function prAuto(config: Pick<ConfigStore, "readValue">): Promise<boolean> {
  try {
    return (await config.readValue(DEV_PR_AUTO_CONFIG_KEY)).value?.trim() === "true";
  } catch {
    return false;
  }
}

/** What a close says, and the commit it made. */
export interface BatchClose { lines: string[]; hash?: string }

export async function closeDevBatch(
  deps: { files: Files; shell: Shell; config: Pick<ConfigStore, "readValue">; opener?: PullRequestOpener },
  input: CloseInput,
): Promise<BatchClose> {
  const { located, batch } = input;
  const rerun = closeCommand(located.code, batch);
  const verdictName = `${located.prefix}-VERIFY-${batch}.md`;
  let verdictText: string;
  try {
    verdictText = await deps.files.read(`${WORKSPACE}/${located.dir}/${verdictName}`);
  } catch {
    return { lines: [notAudited(`${located.dir}/${verdictName}`, auditCommand(located.code, batch))] };
  }
  const verdict = lastVerdict(parseVerdictFile(verdictText));
  if (verdict?.verdict !== "VALID") {
    return { lines: [notValid(verdictName, verdict?.verdict ?? "missing")] };
  }
  if (input.touched.length === 0) {
    return { lines: [noFileRecorded(batch, located.code)] };
  }
  if (input.verdictMark === null || input.verdictMark === verdictMarkOf(verdictText)) {
    return { lines: [verdictNotRewritten(verdictName, batch, auditCommand(located.code, batch))] };
  }
  let sheetText: string;
  try {
    sheetText = await deps.files.read(`${WORKSPACE}/${located.dir}/${located.name}`);
  } catch {
    return { lines: [sheetUnreadableAtClose(`${located.dir}/${located.name}`)] };
  }
  const open = openSteps(parseImplementSheet(sheetText)).map((s) => s.number);
  if (open.length > 0) {
    return { lines: [tddBoxOpen(open.join(", "), located.name, located.code, batch)] };
  }

  const current = await runGit(deps.shell, GIT_CURRENT_BRANCH_COMMAND);
  const branch = current.exitCode === 0 ? current.stdout.trim() : "";
  if (branch === "") return { lines: [NO_CURRENT_BRANCH + rerun] };
  const base = await runGit(deps.shell, GIT_DEFAULT_BRANCH_COMMAND);
  const defaultBranch = base.exitCode === 0 ? parseDefaultBranch(base.stdout) : null;
  const wanted = input.pack.contrib.branch?.trim();
  let onBranch = branch;
  const notes: string[] = [];
  if (wanted && defaultBranch !== null && branch === defaultBranch) {
    const made = await createWorkBranch(deps.shell, wanted, located.code, batch);
    if (!made.ok) return { lines: [defaultBranchAsksWorkBranch(branch, wanted, made.reason, rerun)] };
    onBranch = made.branch;
    notes.push(branchCreated(made.branch, branch, wanted));
  }

  const parsed = parseBatchSheet(sheetText);
  const sheetName = parsed.name ?? located.name;
  const message = `feat(${located.code}): ${sheetName} (batch ${batch})`;
  const summary: PrSummary = {
    batch: `${located.prefix} ${batch} — ${sheetName}, from \`${located.dir}/${located.name}\`.`,
    layers: layersOf(input.pack, input.touched),
    validations: verdict.validations,
    assumptions: parsed.assumptions ?? [],
    audit: `VALID${verdict.when ? ` (${verdict.when})` : ""}, \`${located.dir}/${verdictName}\`.`,
    notRun: verdict.notRun.join("; "),
  };
  const result = await closeBatch(
    { shell: deps.shell, files: deps.files, opener: deps.opener },
    {
      touched: input.touched, message, branch: onBranch, work: { folder: input.work.folder, vfsPath: input.work.vfsPath },
      push: input.push, ...(input.rules === undefined ? {} : { rules: input.rules }), openPr: input.openPr || (await prAuto(deps.config)), summary, rerun,
    },
  );
  if (!result.committed) return { lines: [...notes, ...result.lines] };
  return { hash: result.hash, lines: [...notes, ...result.lines, ...await markDone(deps.files, located, batch, sheetText, input.today)] };
}

/** The work branch's name from the pack's pattern: its first alternative before `/`, then `<code>-f<n>`. */
export function workBranchName(pattern: string, code: string, batch: string): string | null {
  return workBranchFromPattern(pattern, `${code}-${batch.toLowerCase()}`);
}

async function createWorkBranch(
  shell: Pick<Shell, "run">, pattern: string, code: string, batch: string,
): Promise<{ ok: true; branch: string } | { ok: false; reason: string }> {
  const name = workBranchName(pattern, code, batch);
  if (name === null) return { ok: false, reason: noBranchName(pattern) };
  const exists = await runGit(shell, `git rev-parse --verify --quiet ${shellQuote(`refs/heads/${name}`)}`);
  if (exists.exitCode === 0) return { ok: false, reason: branchExistsSwitchToIt(name) };
  const made = await runGit(shell, `git switch -c ${shellQuote(name)}`);
  if (made.exitCode !== 0) {
    return { ok: false, reason: switchFailed(name, (made.stderr || made.stdout).trim().split("\n")[0] || `exit ${made.exitCode}`) };
  }
  return { ok: true, branch: name };
}

/** The sheet's title and the global plan's batch marked done; a file that cannot be written is said. */
async function markDone(files: Files, located: LocatedSheet, batch: string, sheetText: string, today: string): Promise<string[]> {
  const out: string[] = [];
  const sheetPath = `${WORKSPACE}/${located.dir}/${located.name}`;
  const planName = `${located.prefix}-PLAN.md`;
  try {
    const now = await files.read(sheetPath).catch(() => sheetText);
    const marked = markSheetDone(now, today);
    if (marked !== now) await files.write(sheetPath, marked);
    out.push(sheetMarkedDone(located.name, today));
  } catch (e) {
    out.push(sheetNotMarkedDone(located.name, firstLineOf(e)));
  }
  try {
    const plan = await files.read(`${WORKSPACE}/${located.dir}/${planName}`);
    const marked = markPlanBatchDone(plan, batch, today);
    if (marked !== plan) {
      await files.write(`${WORKSPACE}/${located.dir}/${planName}`, marked);
      out.push(planBatchMarkedDone(planName, batch));
    }
  } catch {
    out.push(planNotFound(planName, batch));
  }
  return out;
}
