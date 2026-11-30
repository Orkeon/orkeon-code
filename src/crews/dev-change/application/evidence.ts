// The facts a change brief stands on, gathered by code before anything is written: the origin read whole (an issue
// by `gh issue view`, a file of the checkout, or the text typed), and for a bug or a perf change the one command
// run - the `--run` one, else one the model proposes - accepted only when it is a narrow test command of the pack
// or the product's CLI followed by plain words (no path out of the checkout, no glob or expansion). Its output goes
// to repro-<code>.txt. A bug that does not fail - or whose command never ran (exit 126, 127) or was killed - a
// measurement that fails, or a run that times out stops the step: nothing else is written.
import type { Files, Llm, Shell } from "../../../shared/application/ports.ts";
import { firstLine, readRequest } from "../../../shared/application/dev/source-step.ts";
import type { RepoPackCommands } from "../../../shared/domain/dev/repo-pack.ts";
import { checkValidation, plainWords } from "../../../shared/domain/dev/test-commands.ts";
import { REPRO_SCHEMA } from "./prompts.ts";
import { buildReproPrompt } from "./change-material.ts";
import { rootedShell } from "../../../shared/application/dev/rooted-shell.ts";
import type { CheckoutRoot } from "../../../shared/domain/dev/checkouts.ts";
import { GLOB_OR_EXPANSION, MEASURES_THE_COST, PATH_OUT_OF_CHECKOUT, REPRODUCES_THE_BUG, SHELL_OPERATOR_AFTER_CLI, commandNamesNoRepository, evidenceCouldNotRun, couldNotStart, didNotReproduce, issueNamesNoRepository, issuePrintedNoJson, issueRepositoryUnknown, issueViewFailed, measuredFact, measurementFailed, noCommandPicked, ranOutOfTime, reproductionFact, runMayNotRun, runtimeRefused, wasKilled } from "./messages.ts";
import { NOT_ONE_LINE } from "../../../shared/domain/dev/messages.ts";
import { errorText } from "../../../shared/domain/error-text.ts";
import { answerDidNotParse } from "../../../shared/application/agents/messages.ts";

export const REPRO_TIMEOUT_SECONDS = 600;
const MAX_COMMAND_CHARS = 400;
const MAX_OUTPUT_CHARS = 200_000;
const TAIL_LINES = 15;
const ISSUE = /^#(\d{1,7})$/;
/** An issue a reference names the repository of: `<folder>#<n>` (a repository of the opened folder) or
 *  `<owner>/<repo>#<n>` (gh's own -R). */
const NAMED_ISSUE = /^([A-Za-z0-9][A-Za-z0-9._-]*)(?:\/([A-Za-z0-9][A-Za-z0-9._-]*))?#(\d{1,7})$/;
/** `<repository>: <command>`, a command of a folder of several repositories. */
const TARGETED = /^([A-Za-z0-9][A-Za-z0-9._-]*):\s+(\S.*)$/;
/** Exits of a shell that never ran the command: 126 not executable, 127 not found. */
const NOT_RUN_EXITS = new Set([126, 127]);

/** `gh issue view <n>`, in the repository `-R <owner>/<repo>` names when given. */
export const issueCommand = (n: string, ownerRepo?: string): string =>
  `gh issue view ${n}${ownerRepo === undefined ? "" : ` -R ${ownerRepo}`} --json number,title,body,url`;

/** The origin read, and the repository of the opened folder its issue lives in, when the reference named one. */
export type Origin = { text: string; from: string; repository?: string } | { refused: string };

/** Where an issue is read: the command, the shell it runs on, the repository it names. */
type IssueRead = { n: string; command: string; shell: Pick<Shell, "run">; from: string; repository?: string };

/** The issue an origin names, or why it is refused, or null when the origin is no issue. With `repositories` (a
 *  folder of several, ADR 0054), a bare `#<n>` is refused: gh would run where no repository is. */
function issueOf(step: string, shell: Pick<Shell, "run">, origin: string, repositories: readonly CheckoutRoot[]): IssueRead | { refused: string } | null {
  const names = repositories.map((r) => r.name);
  const bare = ISSUE.exec(origin);
  if (bare !== null) {
    if (names.length > 0) return { refused: issueNamesNoRepository(step, bare[1], names) };
    return { n: bare[1], command: issueCommand(bare[1]), shell, from: `issue #${bare[1]}` };
  }
  const named = NAMED_ISSUE.exec(origin);
  if (named === null) return null;
  const [, first, second, n] = named;
  if (second !== undefined) {
    const ownerRepo = `${first}/${second}`;
    return { n, command: issueCommand(n, ownerRepo), shell, from: `issue ${ownerRepo}#${n}` };
  }
  if (names.length === 0) return null;
  const root = repositories.find((r) => r.name === first);
  if (root === undefined) return { refused: issueRepositoryUnknown(step, first, n, names) };
  return { n, command: issueCommand(n), shell: rootedShell(shell, root), from: `issue ${first}#${n}`, repository: first };
}

/** The origin read whole: an issue by gh, else a file of the checkout or the text typed. `repositories` are those
 *  of a folder of several (ADR 0054), [] in one checkout. */
export async function readOrigin(
  step: string, deps: { shell: Pick<Shell, "run">; files: Pick<Files, "read"> }, origin: string,
  repositories: readonly CheckoutRoot[] = [],
): Promise<Origin> {
  const issue = issueOf(step, deps.shell, origin, repositories);
  if (issue === null) return readRequest(step, deps.files, origin);
  if ("refused" in issue) return issue;
  const command = issue.command;
  let out: string;
  try {
    const r = await issue.shell.run(command);
    if (r.exitCode !== 0) throw new Error((r.stderr || r.stdout).trim() || `exit ${r.exitCode}`);
    out = r.stdout;
  } catch (e) {
    return { refused: issueViewFailed(step, command, firstLine(e)) };
  }
  try {
    const v = JSON.parse(out) as { number?: number; title?: string; body?: string; url?: string };
    const text = [`#${v.number ?? issue.n} ${v.title ?? ""}`.trim(), v.url ?? "", "", v.body ?? ""].join("\n").trim();
    return { text, from: issue.from, ...(issue.repository === undefined ? {} : { repository: issue.repository }) };
  } catch {
    return { refused: issuePrintedNoJson(step, command) };
  }
}

/** The values a word of the CLI may carry a path in: the word, what follows each `=` (`--out=x`, `out=x`,
 *  `--a=b=/x`) and, for short options, what follows each letter of the cluster (`-o/x`, `-xf/x`). */
function pathValues(word: string): string[] {
  const values = [word];
  for (let i = word.indexOf("="); i >= 0; i = word.indexOf("=", i + 1)) values.push(word.slice(i + 1));
  const cluster = /^-[A-Za-z]+/.exec(word);
  if (cluster !== null) for (let i = 2; i <= cluster[0].length; i++) values.push(word.slice(i));
  return values;
}

const outOfCheckout = (value: string): boolean =>
  value.split(/[\\/]/).includes("..") || value.startsWith("/") || value.startsWith("~") || /^[A-Za-z]:/.test(value) || value.includes("\\");

/** Why a command may not run, null when it may: a narrow test command of the pack, or the CLI and plain words. */
export function commandProblem(command: string, commands: RepoPackCommands): string | null {
  const c = command.trim();
  if (c === "" || /[\r\n]/.test(c) || c.length > MAX_COMMAND_CHARS) return NOT_ONE_LINE;
  const cli = commands.cli?.trim() ?? "";
  if (cli !== "" && (c === cli || c.startsWith(`${cli} `))) {
    if (!plainWords(c)) return SHELL_OPERATOR_AFTER_CLI;
    const tail = c.slice(cli.length);
    let quoted = false;
    for (const ch of tail) {
      if (ch === '"') quoted = !quoted;
      else if (/[$`]/.test(ch) || (!quoted && /[*?[\]{}]/.test(ch))) return GLOB_OR_EXPANSION;
    }
    for (const word of tail.trim().split(/\s+/).filter((w) => w !== "")) {
      if (pathValues(word.replace(/"/g, "")).some(outOfCheckout)) return PATH_OUT_OF_CHECKOUT;
    }
    return null;
  }
  const check = checkValidation(c, commands);
  return check.ok ? null : check.reason;
}

function packCommandList(commands: RepoPackCommands): string[] {
  return [commands.testClass, commands.testProject, commands.testIntegration, commands.cli === undefined ? undefined : `${commands.cli} <arguments>`]
    .filter((c): c is string => c !== undefined && c.trim() !== "");
}

export interface Ran { command: string; exitCode: number; seconds: number; timedOut: boolean; output: string; refused: boolean }

/** A checkout a reproduction may run in: its name ("" for the opened folder's own) and its pack's commands. */
export interface EvidenceTarget { name: string; commands: RepoPackCommands }

/** The listed commands: bare in one checkout, each after its repository's name in a folder of several. */
function commandList(targets: readonly EvidenceTarget[]): string[] {
  return targets.flatMap((t) => packCommandList(t.commands).map((c) => (t.name === "" ? c : `${t.name}: ${c}`)));
}

/** The target a command names and the command alone; one target that is the opened folder takes it whole, and a
 *  single repository takes a command that names none. */
function targetOf(command: string, targets: readonly EvidenceTarget[]): { target: EvidenceTarget; command: string } | { problem: string } {
  const c = command.trim();
  if (targets.length === 1 && targets[0].name === "") return { target: targets[0], command: c };
  const m = TARGETED.exec(c);
  const named = m === null ? undefined : targets.find((t) => t.name === m[1]);
  if (m !== null && named !== undefined) return { target: named, command: m[2].trim() };
  if (targets.length === 1) return { target: targets[0], command: c };
  return { problem: commandNamesNoRepository(targets.map((t) => t.name)) };
}

/** The command checked against the pack of the checkout it names. */
function checked(command: string, targets: readonly EvidenceTarget[]): { target: EvidenceTarget; command: string } | { problem: string } {
  const t = targetOf(command, targets);
  if ("problem" in t) return t;
  const problem = commandProblem(t.command, t.target.commands);
  return problem === null ? t : { problem };
}

/** The command to run and the checkout it runs in: the --run one, else the model's (re-asked once), checked by
 *  commandProblem against that checkout's pack. */
export async function pickCommand(
  step: string, llm: Pick<Llm, "extract">, kind: "bug" | "perf", given: string, origin: string, targets: readonly EvidenceTarget[],
): Promise<{ command: string; target: EvidenceTarget } | { refused: string }> {
  if (given !== "") {
    const t = checked(given, targets);
    return "problem" in t ? { refused: runMayNotRun(step, given, t.problem) } : t;
  }
  const several = targets.some((t) => t.name !== "");
  let problems: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    let command = "";
    try {
      const v = await llm.extract(buildReproPrompt(kind, origin, commandList(targets), problems, several), REPRO_SCHEMA) as { command?: unknown };
      command = typeof v?.command === "string" ? v.command.trim() : "";
    } catch (e) {
      problems = [answerDidNotParse(errorText(e))];
      continue;
    }
    const t = checked(command, targets);
    if (!("problem" in t)) return t;
    problems = [`'${command}': ${t.problem}`];
  }
  const what = kind === "bug" ? REPRODUCES_THE_BUG : MEASURES_THE_COST;
  return { refused: noCommandPicked(step, what, problems[0] ?? "none") };
}

export async function runEvidence(shell: Pick<Shell, "run">, command: string, clock: () => Date): Promise<Ran> {
  const start = clock().getTime();
  let exitCode = -1;
  let timedOut = false;
  let output = "";
  let refused = false;
  try {
    const r = await shell.run(command, { timeoutSeconds: REPRO_TIMEOUT_SECONDS });
    exitCode = r.exitCode;
    timedOut = r.timedOut === true;
    output = [r.stdout, r.stderr].filter((s) => s !== "").join("\n");
  } catch (e) {
    output = runtimeRefused(firstLine(e));
    refused = true;
  }
  const seconds = Math.round((clock().getTime() - start) / 100) / 10;
  return { command, exitCode, seconds, timedOut, output: output.slice(0, MAX_OUTPUT_CHARS), refused };
}

export function reproFile(ran: Ran, date: string): string {
  return [
    `command: ${ran.command}`, `date: ${date}`, `exit: ${ran.timedOut ? "timed out" : ran.exitCode}`, `seconds: ${ran.seconds}`, "",
    ran.output,
  ].join("\n").trimEnd() + "\n";
}

/** The lines of § 2 code writes from the run. */
export function factLines(kind: "bug" | "perf", ran: Ran, fileName: string): string[] {
  const tail = ran.output.trimEnd().split(/\r?\n/).slice(-TAIL_LINES).map((l) => `  ${l.replace(/```/g, "'''")}`.trimEnd());
  const head = kind === "bug"
    ? reproductionFact(ran.command, ran.exitCode, ran.seconds, fileName)
    : measuredFact(ran.command, ran.seconds, ran.exitCode, fileName);
  return ran.output.trim() === "" ? [head] : [head, "- **Observed** (last lines):", "", "  ```text", ...tail, "  ```"];
}

/** Why the run stops the step, null when it stands as evidence. */
export function runStop(step: string, kind: "bug" | "perf", ran: Ran, shown: string): string | null {
  if (ran.refused) return evidenceCouldNotRun(step, ran.command, ran.output);
  if (ran.timedOut) return ranOutOfTime(step, ran.command, REPRO_TIMEOUT_SECONDS, shown);
  if (kind === "bug" && NOT_RUN_EXITS.has(ran.exitCode)) {
    return couldNotStart(step, ran.command, ran.exitCode, shown);
  }
  if (kind === "bug" && ran.exitCode > 128) {
    return wasKilled(step, ran.command, ran.exitCode, shown);
  }
  if (kind === "bug" && ran.exitCode === 0) {
    return didNotReproduce(step, ran.command, shown);
  }
  if (kind === "perf" && ran.exitCode !== 0) {
    return measurementFailed(step, ran.command, ran.exitCode, shown);
  }
  return null;
}
