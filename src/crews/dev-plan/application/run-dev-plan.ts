// /dev-plan's use case: checks the inputs and the checkout, resolves the spec or change
// brief and stops on a Blocking open question before anything else is read, refuses to
// write over a plan unless asked and never over one whose work has started, inventories
// the code by the index, asks the model for the plan as JSON (once more on a refused
// answer), renders and self-checks the plan and its sheets, writes them with plan.json,
// then has the read-only reviewer question the plan once and writes its rows into the
// files. The model writes no file; nothing is written outside the code's folder, and
// nothing under .claude/.
import type { AnchorIndex, CodeIndex, Files, Llm, Logger, Shell } from "../../../shared/application/ports.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import { readLanguage } from "../../../shared/application/answer-language.ts";
import { loadDevContext } from "../../../shared/application/dev/load-dev-context.ts";
import { resolveCheckouts } from "../../../shared/application/dev/resolve-checkouts.ts";
import { buildOutputsOf, repositoryPacks } from "../../../shared/application/dev/find-repo-pack.ts";
import type { RepositoryPack } from "../../../shared/application/dev/find-repo-pack.ts";
import { readPlanSource, resolvePlanSource } from "../../../shared/application/dev/plan-source.ts";
import type { ResolvedSource } from "../../../shared/application/dev/plan-source.ts";
import { runSubAgent } from "../../../shared/application/agents/run-sub-agent.ts";
import { PhaseTimer } from "../../../shared/application/dev/phase-timer.ts";
import { classifyArtefact, compareBatchIds } from "../../../shared/domain/dev/artefacts.ts";
import { blockingStop } from "../../../shared/domain/dev/spec-format.ts";
import type { PlanSource } from "../../../shared/domain/dev/spec-format.ts";
import { parseBatchSheet, parseGlobalPlan } from "../../../shared/domain/dev/plan-format.ts";
import { planSelfCheck } from "../../../shared/domain/dev/plan-checks.ts";
import { REVIEWER_CHARTER } from "../../../shared/domain/dev/reviewer-charter.ts";
import { REVIEW_ANSWER_SCHEMA, reviewChecks } from "../../../shared/domain/dev/review-answer.ts";
import type { ReviewAnswer } from "../../../shared/domain/dev/review-answer.ts";
import { reviewSystem } from "../../../shared/domain/dev/prompts.ts";
import { buildReviewAnswerPrompt, buildReviewBrief } from "../../../shared/domain/dev/review-brief.ts";
import { PLAN_ANSWER_SCHEMA, checkPlanAnswer } from "../domain/plan-answer.ts";
import type { PlanAnswer, PlanCheckContext } from "../domain/plan-answer.ts";
import { INVENTORY_CAPS, renderInventory } from "../domain/inventory-model.ts";
import type { Inventory } from "../domain/inventory-model.ts";
import { renderPlan, repoLines } from "../domain/plan-render.ts";
import type { RenderInput, RenderedPlan } from "../domain/plan-render.ts";
import { MAX_PLAN_PROMPT_CHARS, SOURCE_CHARS, buildPlanPrompt } from "./plan-prompt-fit.ts";
import type { PlanPromptInput } from "./plan-prompt-fit.ts";
import type { PlanMaterial } from "./prompts.ts";

type PlanRepository = NonNullable<PlanMaterial["repositories"]>[number];
import { buildInventory } from "./inventory.ts";
import { noPrecedents, precedentsLine, recallQuery } from "../../../shared/application/dev/step-precedents.ts";
import type { StepPrecedents } from "../../../shared/application/dev/step-precedents.ts";
import { checkAnchorPaths, repairAnchorKinds } from "./anchor-paths.ts";
import type { AnchorListings } from "./anchor-paths.ts";
import { BAD_INPUT_REPLACE, BAD_INPUT_SOURCE, BOTH_LINES, COMMANDS_LINE, END_LINE, REFUSED_TWICE, REVIEWED_FAILS_SELF_CHECK, ROWS_NOT_WRITTEN, SETTLE_CHANGE, SETTLE_SPEC, answerThenReplan, batchIsDone, planCannotBeReadNothingReplaced, planFileNotWritten, everyBatch, fewerBatches, inventoryFromTitles, namesNoTraceableId, noRoomForInventory, notInPack, planBlocked, planExists, planWritten, recordsWorkDone, planRendererDefect, reviewHead, reviewNotRunWithCause, stepIsTicked, tddLineTicked, planTitleNamesNoKind, titleReadsDone, unreviewed } from "./messages.ts";
import { PERMISSION_GATE_OFF as GATE_OFF } from "../../../shared/application/dev/messages.ts";
import { answerAskedAgain, answerDidNotParse } from "../../../shared/application/agents/messages.ts";
import { errorText } from "../../../shared/domain/error-text.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";

export interface DevPlanInputs { source?: unknown; replace?: unknown }   // source: the token, null for none
export interface DevPlanDeps {
  files: Files; shell: Pick<Shell, "run">; config: Pick<ConfigStore, "readValue">;
  index: CodeIndex; anchors: AnchorIndex; llm: Pick<Llm, "extract" | "act" | "permissionGateEnabled">;
  log: Logger; clock: () => Date;
  /** The shared memory's code-triggered recall (T2); absent, nothing is recalled. */
  precedents?: StepPrecedents;
  /** The route of the plan reviewer's act to a cheaper or stronger profile (shared/application/agents/route-agent.ts actRoute);
   *  absent, the act runs on the crew's profile. */
  route?: ActRoute;
}
export const PLAN_JSON = "plan.json";

const MAX_SOURCE_TOKEN = 300;
const MAX_WARNINGS = 5;
const MAX_PROBLEM_LINES = 12;
const LIST_CAP = 1000;
const MIN_INVENTORY_CHARS = 2_000;
/** Room kept for the problems of a re-ask when the inventory is sized to the prompt. */
const REASK_RESERVE = 4_000;

const firstLine = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split("\n")[0];
const pad2 = (n: number): string => String(n).padStart(2, "0");
const dateOf = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

class WriteFailure extends Error {
  readonly shown: string;
  constructor(shown: string, cause: unknown) {
    super(firstLine(cause));
    this.shown = shown;
  }
}

interface Place { folderVfs: string; folderShown: string; shown: (name: string) => string; vfs: (name: string) => string }

function placeOf(source: ResolvedSource): Place {
  const folderVfs = source.folderShown === "" ? WORKSPACE : `${WORKSPACE}/${source.folderShown}`;
  return {
    folderVfs, folderShown: source.folderShown,
    shown: (name) => (source.folderShown === "" ? name : `${source.folderShown}/${name}`),
    vfs: (name) => `${folderVfs}/${name}`,
  };
}

function checkInputs(input: DevPlanInputs): { source: string | null; replace: boolean } | string {
  const { source, replace } = input;
  if (source !== undefined && source !== null && (typeof source !== "string" || source.length > MAX_SOURCE_TOKEN)) {
    return BAD_INPUT_SOURCE;
  }
  if (replace !== undefined && typeof replace !== "boolean") return BAD_INPUT_REPLACE;
  const token = typeof source === "string" && source.trim() !== "" ? source.trim() : null;
  return { source: token, replace: replace === true };
}

/** The repositories of a folder of several, each with its own pack's lines (ADR 0054); [] in one checkout. */
function repositoriesOf(packs: readonly RepositoryPack[]): PlanRepository[] {
  return packs.map((r) => {
    const lines = repoLines(r.found?.pack ?? null, r.found?.shown ?? null);
    return { name: r.root.name, commands: lines.commands, layout: lines.layout };
  });
}

function warningLines(warnings: readonly string[]): string[] {
  const lines = warnings.slice(0, MAX_WARNINGS).map((w) => `warning: ${w}`);
  if (warnings.length > MAX_WARNINGS) lines.push(`  … ${warnings.length - MAX_WARNINGS} more warnings`);
  return lines;
}

function problemLines(problems: readonly string[]): string[] {
  const lines = problems.slice(0, MAX_PROBLEM_LINES).map((p) => `  ${p}`);
  if (problems.length > MAX_PROBLEM_LINES) lines.push(`  … ${problems.length - MAX_PROBLEM_LINES} more`);
  return lines;
}

// ---- an existing plan (§ 2.9) ------------------------------------------------------

type Existing = { ok: true; sheets: string[] } | { ok: false; text: string };

/** What a plan or sheet records as done: a done batch, a ticked box, a ticked TDD line, a done title. */
function workDone(text: string, kind: "plan" | "sheet"): string | null {
  if (kind === "plan") {
    const plan = parseGlobalPlan(text);
    const done = plan.batches.find((b) => b.state.kind === "done");
    if (done) return batchIsDone(done.id);
    for (const b of plan.batches) {
      const box = b.steps.find((s) => s.done);
      if (box) return stepIsTicked(box.number, b.id);
    }
    return null;
  }
  const sheet = parseBatchSheet(text);
  if (sheet.doneDate !== undefined) return titleReadsDone(sheet.doneDate);
  const ticked = sheet.steps.find((s) => s.tdd !== null && (s.tdd.red || s.tdd.green || s.tdd.cost));
  if (ticked) return tddLineTicked(ticked.number);
  return null;
}

async function existingPlan(files: Files, place: Place, source: ResolvedSource, replace: boolean): Promise<Existing> {
  let names: string[];
  try {
    names = (await files.list(place.folderVfs, LIST_CAP)).map((n) => n.replace(/\/+$/, ""));
  } catch {
    names = [];
  }
  const own = names
    .map((n) => classifyArtefact(n))
    .filter((a) => a !== null && (a.kind === "plan" || a.kind === "sheet") && a.prefix === source.prefix);
  if (own.length === 0) return { ok: true, sheets: [] };
  const planName = `${source.prefix}-PLAN.md`;
  if (!replace) {
    return {
      ok: false,
      text: planExists(place.shown(planName), source.code),
    };
  }
  const sheets: string[] = [];
  for (const a of own) {
    if (a === null) continue;
    let text: string;
    try {
      text = await files.read(place.vfs(a.name));
    } catch (e) {
      return { ok: false, text: planCannotBeReadNothingReplaced(place.shown(a.name), firstLine(e)) };
    }
    const done = workDone(text, a.kind === "plan" ? "plan" : "sheet");
    if (done !== null) {
      return {
        ok: false,
        text: recordsWorkDone(place.shown(a.name), done),
      };
    }
    if (a.kind === "sheet") sheets.push(a.name);
  }
  sheets.sort((x, y) => compareBatchIds(classifyArtefact(x)?.batch ?? x, classifyArtefact(y)?.batch ?? y));
  return { ok: true, sheets };
}

// ---- the plan ----------------------------------------------------------------------

interface Planned { answer: PlanAnswer; rendered: RenderedPlan; repairs: string[] }

async function askPlan(
  deps: DevPlanDeps, promptInput: PlanPromptInput, checkCtx: PlanCheckContext, render: (a: PlanAnswer) => RenderedPlan,
  sourceIds: readonly string[], timer: PhaseTimer,
): Promise<{ ok: true; planned: Planned } | { ok: false; problems: string[] }> {
  let problems: string[] = [];
  const listings: AnchorListings = new Map();   // one listing per folder for the run, not per attempt
  for (let attempt = 1; attempt <= 2; attempt++) {
    let value: unknown;
    try {
      value = await timer.time("draft", () => deps.llm.extract(buildPlanPrompt(promptInput, problems), PLAN_ANSWER_SCHEMA));
    } catch (e) {
      problems = [answerDidNotParse(errorText(e))];
      deps.log.info(answerAskedAgain("dev-plan", problems));
      continue;
    }
    const checked = checkPlanAnswer(value, checkCtx);
    if (!checked.ok) {
      problems = checked.problems;
      deps.log.info(answerAskedAgain("dev-plan", problems));
      continue;
    }
    const repairs = await repairAnchorKinds(deps.files, checked.value, listings);
    const paths = await checkAnchorPaths(deps.files, checked.value, listings);
    if (paths.length > 0) {
      problems = paths;
      deps.log.info(answerAskedAgain("dev-plan", problems));
      continue;
    }
    const rendered = render(checked.value);
    const self = planSelfCheck({ plan: rendered.plan, sheets: rendered.sheets, sourceIds });
    if (!self.ok) {
      deps.log.warn(planRendererDefect(self.problems[0]));
      problems = self.problems;
      continue;
    }
    return { ok: true, planned: { answer: checked.value, rendered, repairs } };
  }
  return { ok: false, problems };
}

function planJson(generated: Date, source: ResolvedSource, inventory: Inventory, answer: PlanAnswer, review: ReviewAnswer | null): string {
  return `${JSON.stringify({
    version: 1, generated: generated.toISOString(), source: source.sourceShown, prefix: source.prefix,
    inventory, answer, review,
  }, null, 2)}\n`;
}

async function writeOne(files: Files, place: Place, name: string, content: string): Promise<void> {
  try {
    await files.write(place.vfs(name), content);
  } catch (e) {
    throw new WriteFailure(place.shown(name), e);
  }
}

// ---- the end message (§ 3.3) -------------------------------------------------------

function batchLines(rendered: RenderedPlan, answer: PlanAnswer): string[] {
  const summary = parseGlobalPlan(rendered.plan.text).summary;
  return answer.batches.map((b, k) => {
    const row = summary[k];
    const deps = row === undefined || row.dependsOn.length === 0 ? "—" : row.dependsOn.join(", ");
    return `  F${k + 1} — ${b.name} — ${plural(b.steps.length, "step", "steps")} — ${row?.ids ?? "—"} — depends on ${deps}`;
  });
}

/** The next step: the first batch, and with more than one /dev-batches, which runs them all in their order (L-7). */
function nextCommand(answer: PlanAnswer, planShown: string, code: string): string {
  const first = `/dev-batches ${planShown} F1`;
  if (answer.batches.length < 2) return END_LINE.replace("{command}", first);
  return END_LINE.replace("{command}", everyBatch(first, code));
}

function reviewLines(review: ReviewAnswer): string[] {
  if (review.rows.length === 0) return [`review: ${review.verdict}`];
  const blocking = review.rows.filter((r) => r.severity === "Blocking").length;
  const majors = review.rows.length - blocking;
  const places = new Set<string>();
  if (blocking > 0) places.add("Blocking: § 4");
  for (const r of review.rows) {
    if (r.severity !== "Major") continue;
    places.add(r.target === "plan" ? "plan: § 4" : `${r.target}: under ## Decisions`);
  }
  return [
    reviewHead(review.verdict, blocking, majors, [...places].join("; ")),
    ...review.rows.map((r) => `  ${r.severity} ${r.target} — ${r.question} (${r.evidence})`),
  ];
}

function absentWarning(absent: readonly string[], planName: string, code: string): string[] {
  if (absent.length === 0) return [];
  const where = absent.some((k) => k.startsWith("layout.")) ? BOTH_LINES : COMMANDS_LINE;
  return [notInPack(absent.join(", "), where, planName, code)];
}

// ---- the run -----------------------------------------------------------------------

export async function runDevPlan(input: DevPlanInputs, deps: DevPlanDeps): Promise<string> {
  // 1. Inputs.
  const checked = checkInputs(input);
  if (typeof checked === "string") return checked;
  // 2. Checkout: the opened folder, or the repositories of its subfolders (ADR 0054).
  const checkouts = await resolveCheckouts("dev-plan", deps.shell, deps.files);
  if ("refused" in checkouts) return checkouts.refused;
  // 3. Context.
  const ctx = await loadDevContext(deps);
  const packs = await repositoryPacks(deps.files, checkouts, ctx.warnings);
  const repositories = repositoriesOf(packs);
  // 4. Source.
  const resolution = await resolvePlanSource(deps.files, ctx.work, checked.source);
  if (!resolution.ok) return resolution.text;
  const source = resolution.source;
  const read = await readPlanSource(deps.files, source);
  if (!read.ok) return read.text;
  const parsed: PlanSource = read.parsed;
  // 5. Blocking gate: nothing else is read.
  if (parsed.blocking.length > 0) return blockingStop(source.sourceShown, source.kind, source.code, parsed.blocking);
  // 6. Ids.
  if (parsed.ids.length === 0) return namesNoTraceableId(source.sourceShown);
  if (source.kind === "change" && parsed.changeKind === undefined) {
    return planTitleNamesNoKind(source.sourceShown);
  }
  // 7. Existing plan.
  const place = placeOf(source);
  const existing = await existingPlan(deps.files, place, source, checked.replace);
  if (!existing.ok) return existing.text;

  // 8. Inventory.
  const timer = new PhaseTimer(deps.clock);
  const pack = ctx.pack;
  const built = await timer.time("inventory", () => buildInventory(deps.index, deps.anchors, {
    titles: parsed.ids.map((i) => ({ id: i.id, title: i.title })),
    workShown: ctx.work.folder,
    layout: pack?.pack.layout ?? null,
    buildOutputs: buildOutputsOf(pack?.pack ?? null, packs),
  }, deps.log));
  if (!built.ok) return built.text;
  const inventory = built.inventory;

  // 9. Prompt. T2: the decisions and code structures of earlier work on these use cases, after the inventory.
  const recalled = await (deps.precedents ?? noPrecedents)("T2", recallQuery([source.code, ...parsed.ids.map((i) => i.title)]));
  const repo = repoLines(pack?.pack ?? null, pack?.shown ?? null);
  const unpinned = parsed.mustNotChange.filter((r) => r.pinnedBy === null).map((r, i) => ({ key: `U${i + 1}`, behaviour: r.behaviour }));
  const pinned = parsed.mustNotChange.flatMap((r) => (r.pinnedBy === null ? [] : [r.pinnedBy]));
  let shownInventory = renderInventory(inventory, INVENTORY_CAPS.promptChars);
  // The language of the free text (answer.language), read once: the same line in the plan's asks and its review.
  const language = await readLanguage(deps.config);
  const promptInput: PlanPromptInput = {
    sourceShown: source.sourceShown, kind: source.kind,
    ...(parsed.changeKind === undefined ? {} : { changeKind: parsed.changeKind }),
    sourceText: read.text.slice(0, SOURCE_CHARS),
    ids: parsed.ids, pinned, unpinned,
    repoCommands: repo.commands, repoLayout: repo.layout, repositories,
    inventory: shownInventory.text, workShown: ctx.work.folder, precedents: recalled.block, language,
  };
  const fixed = buildPlanPrompt({ ...promptInput, sourceText: "", inventory: "" }, []).length;
  const room = MAX_PLAN_PROMPT_CHARS - fixed - REASK_RESERVE;
  // Below the floor the prompt's cut would drop inventory lines the plan's check still counts as shown: refused.
  if (room < MIN_INVENTORY_CHARS) {
    return noRoomForInventory(fixed, MAX_PLAN_PROMPT_CHARS);
  }
  if (shownInventory.text.length > room) {
    shownInventory = renderInventory(inventory, room);
    promptInput.inventory = shownInventory.text;
  }

  // 10. Plan.
  const date = dateOf(deps.clock());
  const sourceIds = parsed.ids.map((i) => i.id);
  const byRef = new Map(inventory.entries.map((e) => [e.ref, e]));
  const renderInput = (answer: PlanAnswer, review: ReviewAnswer | null): RenderInput => ({
    prefix: source.prefix, sourceShown: source.sourceShown, kind: source.kind,
    ...(parsed.changeKind === undefined ? {} : { changeKind: parsed.changeKind }),
    sourceIds: parsed.ids, repo, repositories, inventory: byRef, answer, review, date,
  });
  const checkCtx: PlanCheckContext = {
    sourceIds, shownRefs: shownInventory.shown, refPaths: new Map(inventory.entries.map((e) => [e.ref, e.path])),
    refNames: new Map(inventory.entries.map((e) => [e.ref, e.name])),
    kind: source.kind, ...(parsed.changeKind === undefined ? {} : { changeKind: parsed.changeKind }),
    pinned, unpinned: unpinned.map((u) => u.key), workFolder: ctx.work.folder,
    repositories: repositories.map((r) => r.name),
  };
  const asked = await askPlan(deps, promptInput, checkCtx, (a) => renderPlan(renderInput(a, null)), sourceIds, timer);
  if (!asked.ok) {
    return [REFUSED_TWICE, ...problemLines(asked.problems)].join("\n");
  }
  const { answer } = asked.planned;
  let rendered = asked.planned.rendered;

  // 10b. A replace with fewer batches would leave stale sheets: refused before any write.
  if (existing.sheets.length > answer.batches.length) {
    const extra = existing.sheets.slice(answer.batches.length).map((n) => place.shown(n));
    return fewerBatches(answer.batches.length, existing.sheets.length, extra.join(", "), source.code);
  }

  // 11. Write.
  const generated = deps.clock();
  try {
    await timer.time("write", async () => {
      await writeOne(deps.files, place, rendered.plan.name, rendered.plan.text);
      for (const s of rendered.sheets) await writeOne(deps.files, place, s.name, s.text);
      await writeOne(deps.files, place, PLAN_JSON, planJson(generated, source, inventory, answer, null));
    }, "pass");
  } catch (e) {
    const shown = e instanceof WriteFailure ? e.shown : "a file";
    return planFileNotWritten(shown, firstLine(e));
  }
  const planShown = place.shown(rendered.plan.name);
  deps.log.info(planWritten(planShown, rendered.sheets.length));

  // 12. Review.
  // In a folder of several the parent's pack holds no command: each repository's lines stand in the plan instead.
  const absent = repositories.length === 0 ? absentWarning(repo.absent, rendered.plan.name, source.code) : [];
  const warnings = [...ctx.warnings, ...inventory.warnings, ...absent];
  warnings.push(...asked.planned.repairs);
  if (deps.llm.permissionGateEnabled() === false) warnings.push(GATE_OFF);
  const targets = ["plan", ...answer.batches.map((_, k) => `F${k + 1}`)];
  const outcome = await timer.time("review", () => runSubAgent(timer.timedExtract(deps.llm, "review extract"), {
    charter: REVIEWER_CHARTER,
    system: reviewSystem("plan"),
    brief: buildReviewBrief({
      mode: "plan", folder: place.folderShown === "" ? "." : place.folderShown,
      files: [planShown, ...rendered.sheets.map((s) => place.shown(s.name))],
      source: source.sourceShown, inventory: shownInventory.text, targets, language,
    }),
    schema: REVIEW_ANSWER_SCHEMA,
    answerPrompt: (reply, problems) => buildReviewAnswerPrompt(reply, problems, targets, language),
    ...reviewChecks(targets),
  }, deps.route, deps.log));

  // 13. Review rows into the files; the review is never run again.
  let review: ReviewAnswer | null = null;
  let reviewText: string[];
  if (!outcome.ok) {
    reviewText = [reviewNotRunWithCause(outcome.reason, outcome.problems[0] ?? "no detail")];
  } else {
    const answered = outcome.value;
    review = answered;
    reviewText = reviewLines(answered);
    try {
      const stop = await timer.time("write", async (): Promise<string | null> => {
        if (answered.rows.length > 0) {
          const reviewed = renderPlan(renderInput(answer, answered));
          const self = planSelfCheck({ plan: reviewed.plan, sheets: reviewed.sheets, sourceIds });
          if (!self.ok) {
            return [
              REVIEWED_FAILS_SELF_CHECK,
              ...problemLines(self.problems),
              ROWS_NOT_WRITTEN,
              ...answered.rows.map((r) => `  ${r.severity} ${r.target} — ${r.question} (${r.evidence})`),
            ].join("\n");
          }
          if (reviewed.plan.text !== rendered.plan.text) await writeOne(deps.files, place, reviewed.plan.name, reviewed.plan.text);
          for (const [k, s] of reviewed.sheets.entries()) {
            if (s.text !== rendered.sheets[k].text) await writeOne(deps.files, place, s.name, s.text);
          }
          rendered = reviewed;
        }
        await writeOne(deps.files, place, PLAN_JSON, planJson(generated, source, inventory, answer, answered));
        return null;
      }, "pass");
      if (stop !== null) return stop;
    } catch (e) {
      const shown = e instanceof WriteFailure ? e.shown : "a file";
      return planFileNotWritten(shown, firstLine(e));
    }
  }

  // 15. End message.
  const ids = sourceIds.join(", ");
  const lines = [
    `dev-plan: ${planShown} — ${plural(answer.batches.length, "batch", "batches")}, ${plural(sourceIds.length, "id", "ids")} traced (${ids})`,
    ...batchLines(rendered, answer),
    `files: ${[planShown, ...rendered.sheets.map((s) => s.name), PLAN_JSON].join(", ")}`,
    inventoryFromTitles(inventory.entries.length, inventory.titlesSearched, inventory.index, inventory.calls),
    ...reviewText,
    ...[precedentsLine([recalled])].filter((l) => l !== ""),
    ...warningLines(warnings),
  ];
  const blocking = review?.rows.filter((r) => r.severity === "Blocking").length ?? 0;
  if (blocking > 0) {
    const settle = source.kind === "change" ? SETTLE_CHANGE : SETTLE_SPEC;
    lines.push(
      planBlocked(plural(blocking, "Blocking question", "Blocking questions"), planShown),
      answerThenReplan(blocking === 1 ? "it" : "them", settle, source.code, source.kind === "change" ? " <its kind>" : ""),
    );
  } else if (!outcome.ok) {
    lines.push(unreviewed(source.code));
  } else {
    lines.push(nextCommand(answer, planShown, source.code));
  }
  const timing = timer.line();
  if (timing !== "") {
    deps.log.info(timing);
    lines.push(timing);
  }
  return lines.join("\n");
}
