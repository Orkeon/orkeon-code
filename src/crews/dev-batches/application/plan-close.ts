// The close of a /dev-batches run, once every batch of the plan is done: one push of the work branch
// and one pull request for the whole plan (source-space D79: the batches commit, the run pushes once).
// The pull request's body lists the files of each batch's commit (`merged <hash>` in the log), grouped by
// the pack's layout roots, each audit's validations and each sheet's assumptions, and is written to
// `<work>/pr-<slug>/PR.md`; it is opened through the github tool under --pr or dev.prAuto, else its command
// is handed over. On the default branch nothing is pushed for review, and the close is refused when the pack
// asks for a work branch (the run's commits are on it). A push that fails leaves the run open: the next
// /dev-batches tries the close again, and takes a branch already on origin (pushed by hand) as pushed.
import type { Files, Shell } from "../../../shared/application/ports.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import type { PullRequestOpener } from "../../../shared/application/git/commit-files.ts";
import { defaultBranch, handOverPullRequest, pushBranch, runGit } from "../../../shared/application/git/commit-files.ts";
import type { WorkFolder } from "../../../shared/application/dev/resolve-work-folder.ts";
import type { DevCode } from "../../../shared/application/dev/load-dev-context.ts";
import { lastVerdict } from "../../../shared/domain/dev/verdict-format.ts";
import type { RepoPack } from "../../../shared/domain/dev/repo-pack.ts";
import type { PermissionRule } from "../../../shared/domain/agent-policy/permission.ts";
import { ruleDecision } from "../../../shared/domain/agent-policy/permission.ts";
import {
  DEV_PR_AUTO_CONFIG_KEY, GIT_CURRENT_BRANCH_COMMAND, gitPushCommand, gitPushedCheckCommand, inSubfolder, isPushed, shellQuote,
  workBranchFromPattern,
} from "../../../shared/domain/git/close.ts";
import type { PrSummary } from "../../../shared/domain/git/close.ts";
import { gitBranchExists } from "../../../shared/domain/git/worktree.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import { BEFORE_THIS_RUN, closeNoBranch, closeOnDefault, committedOnDefault, committedOnDefaultWanted, onOriginAlready, planBatches, pushDenied, runStaysOpen } from "./messages.ts";
import type { MergedBatch } from "../domain/batch-progress.ts";
import { pushedToOrigin } from "../../../shared/application/git/messages.ts";

export interface PlanCloseInput {
  code: string;
  dev: DevCode;
  pack: RepoPack | null;
  work: WorkFolder;
  /** The batches' commits, in the log's order. */
  merged: readonly MergedBatch[];
  /** --pr: open the pull request rather than hand it over. */
  pr: boolean;
  /** The session's rules read at the launch: a deny on the push keeps the commits local. */
  rules: readonly PermissionRule[];
  /** In a folder of several repositories, the one this close pushes (its shell runs there, its pack is `pack`,
   *  `merged` holds its batches only): the push rule is read from its folder, the pull request named after it. */
  repository?: string;
}

export interface PlanClose { closed: boolean; lines: string[] }

const LAYERS = ["domain", "application", "infrastructure", "tests"] as const;
const MAX_FILES_PER_COMMIT = 200;

const under = (path: string, root: string): boolean => {
  const r = root.replace(/\/+$/, "");
  return path === r || path.startsWith(`${r}/`);
};

/** The paths grouped by the pack's layout roots, the others last. */
export function filesPerLayer(pack: RepoPack | null, paths: readonly string[]): PrSummary["layers"] {
  const left = new Set(paths);
  const out: PrSummary["layers"] = [];
  for (const layer of LAYERS) {
    const root = pack?.layout[layer];
    if (!root) continue;
    const mine = [...left].filter((p) => under(p, root)).sort();
    mine.forEach((p) => left.delete(p));
    out.push({ layer, paths: mine });
  }
  out.push({ layer: "other", paths: [...left].sort() });
  return out;
}

/** The files of the batches' commits; a commit git cannot show adds none. */
async function filesOf(shell: Pick<Shell, "run">, merged: readonly MergedBatch[]): Promise<string[]> {
  const out = new Set<string>();
  for (const m of merged) {
    if (!/^[0-9a-f]{4,40}$/i.test(m.hash)) continue;
    const r = await runGit(shell, `git show --name-only --format= ${shellQuote(m.hash)}`);
    if (r.exitCode !== 0) continue;
    for (const p of r.stdout.split("\n").map((l) => l.trim()).filter((l) => l !== "").slice(0, MAX_FILES_PER_COMMIT)) out.add(p);
  }
  return [...out];
}

async function prAuto(config: Pick<ConfigStore, "readValue">): Promise<boolean> {
  try {
    return (await config.readValue(DEV_PR_AUTO_CONFIG_KEY)).value?.trim() === "true";
  } catch {
    return false;
  }
}

/** The pull request's summary for the whole plan. */
export function planSummary(input: PlanCloseInput, files: readonly string[]): PrSummary {
  const { dev } = input;
  const plan = dev.plan;
  const feature = plan?.plan.feature ?? input.code;
  const ids = input.merged.map((m) => m.batch);
  const validations: string[] = [];
  const audits: string[] = [];
  const notRun: string[] = [];
  const assumptions: NonNullable<PrSummary["assumptions"]> = [];
  for (const batch of ids) {
    const sheet = dev.sheets.find((s) => s.batch === batch)?.sheet;
    assumptions.push(...(sheet?.assumptions ?? []).map((a) => ({ ...a, id: `${batch} ${a.id}` })));
    const verdicts = dev.verdicts.filter((v) => v.batch === batch);
    const verdict = verdicts.length === 0 ? null : lastVerdict(verdicts[verdicts.length - 1].file);
    if (verdict === null) continue;
    validations.push(...verdict.validations.map((v) => `${batch}: ${v}`));
    audits.push(`${batch} ${verdict.verdict ?? "?"}${verdict.when ? ` (${verdict.when})` : ""}, \`${dev.shown}/${verdicts[verdicts.length - 1].name}\``);
    notRun.push(...verdict.notRun.map((v) => `${batch}: ${v}`));
  }
  return {
    batch: planBatches(plan?.plan.prefix ?? input.code.toUpperCase(), feature, ids.join(", ") || "none", `${dev.shown}/${plan?.name ?? "?"}`,
      input.merged.map((m) => `${m.batch} ${m.hash || BEFORE_THIS_RUN}`).join(", ")),
    layers: filesPerLayer(input.pack, files),
    validations,
    assumptions,
    audit: audits.join("; "),
    notRun: notRun.join("; "),
  };
}

/** True when a session rule denies the push. In a folder of several repositories the call really sent is
 *  `cd -- '<repo>' && git push …` from the opened folder (rooted-shell.ts): that one is checked, and the bare push in the
 *  repository's folder too, so that a rule written for either form holds. */
export function pushRuleDenies(rules: readonly PermissionRule[], repository: string | undefined, pushCommand: string): boolean {
  const denies = (command: string, working_directory: string): boolean =>
    ruleDecision(rules, "shell_command", { command, working_directory }) === "deny";
  if (repository === undefined) return denies(pushCommand, WORKSPACE);
  return denies(inSubfolder(repository, pushCommand), WORKSPACE) || denies(pushCommand, `${WORKSPACE}/${repository}`);
}

export async function closePlan(
  deps: { files: Pick<Files, "write">; shell: Pick<Shell, "run">; config: Pick<ConfigStore, "readValue">; opener?: PullRequestOpener },
  input: PlanCloseInput,
): Promise<PlanClose> {
  const current = await runGit(deps.shell, GIT_CURRENT_BRANCH_COMMAND);
  const branch = current.exitCode === 0 ? current.stdout.trim() : "";
  if (branch === "") {
    return { closed: false, lines: [closeNoBranch(input.code)] };
  }
  const base = await defaultBranch(deps.shell);
  if (base !== null && base === branch) {
    // The pack asks for a work branch: the run made `<prefix>/<code>` (L7-D7), so HEAD went back to the default one.
    // When that branch does not exist, the commits really are on the default one: the close goes on, said.
    const wanted = input.pack?.contrib.branch?.trim();
    const work = wanted ? workBranchFromPattern(wanted, input.code) : null;
    if (wanted && work !== null && (await runGit(deps.shell, gitBranchExists(work))).exitCode === 0) {
      return {
        closed: false,
        lines: [closeOnDefault(branch, wanted, work, input.code)],
      };
    }
    return {
      closed: true,
      lines: [
        ...(wanted ? [committedOnDefaultWanted(wanted, branch)] : []),
        committedOnDefault(branch, gitPushCommand(branch)),
      ],
    };
  }
  const lines: string[] = [];
  const pushCommand = gitPushCommand(branch);
  let pushed = false;
  let closed = true;
  // A confined shell reaches no remote (no network, HOME=/tmp): the user pushes from a terminal, and the
  // remote-tracking ref their push moved, local, tells the next run the branch is on origin.
  const check = await runGit(deps.shell, gitPushedCheckCommand(branch));
  if (check.exitCode === 0 && isPushed(check.stdout)) {
    pushed = true;
    lines.push(onOriginAlready(branch));
  } else if (pushRuleDenies(input.rules, input.repository, pushCommand)) {
    lines.push(pushDenied(pushCommand));
  } else {
    const push = await pushBranch(deps.shell, branch);
    pushed = push.ok;
    closed = push.ok;
    lines.push(push.ok ? pushedToOrigin(branch) : `✗ ${push.line}`);
  }
  const files = await filesOf(deps.shell, input.merged);
  const summary = planSummary(input, files);
  const feature = input.dev.plan?.plan.feature ?? input.code;
  lines.push(...await handOverPullRequest(
    { files: deps.files, opener: deps.opener },
    {
      work: { folder: input.work.folder, vfsPath: input.work.vfsPath }, branch, base, title: `feat(${input.code}): ${feature}`,
      pushed, open: input.pr || (await prAuto(deps.config)), summary,
      ...(input.repository === undefined ? {} : { repository: input.repository }),
    },
  ));
  if (!closed) {
    lines.push(runStaysOpen(input.code, pushCommand));
  }
  return { closed, lines };
}
