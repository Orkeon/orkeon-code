// The change brief's use case (/dev-spec with a kind, or its alias /dev-change): checks the inputs and the checkout,
// finds the code's folder (a spec there refuses: one source per code), reads the origin whole, runs the reproduction of a bug or the measurement of a perf change
// before anything else is written (a bug that does not fail stops), inventories the code by the index, asks the
// model for the brief as JSON (once more on a refused answer; a new brief the model routes as a feature goes on as
// a spec in the same run, runDevSpec over the same ports),
// renders, self-checks and writes CHANGE-<code>.md, then asks its open questions through human_input in forms of at
// most four tabs - the file written after each form that decided something; a tab left empty keeps its question
// open - folds them in, and unless the run is blocked has the read-only reviewer question the brief once. With nobody
// to answer, or a form that cannot be shown, the questions stay in the file and the run ends BLOCKED. An existing
// brief is revised.
import type { CodeIndex, Files, HumanInput, Llm, Logger, Shell } from "../../../shared/application/ports.ts";
import type { ActRoute } from "../../../shared/application/agents/route-agent.ts";
import { stepRules } from "../../../shared/domain/dev/step-rules.ts";
import { shellRuleGuard } from "../../../shared/domain/dev/tool-guards.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import { readLanguage } from "../../../shared/application/answer-language.ts";
import { loadDevContext } from "../../../shared/application/dev/load-dev-context.ts";
import { briefInventory, briefInventoryLine, briefPhrases, renderBriefInventory } from "../../../shared/application/dev/brief-inventory.ts";
import type { BriefInventory } from "../../../shared/application/dev/brief-inventory.ts";
import { questionRound } from "../../../shared/application/dev/question-round.ts";
import type { Folded, RoundState } from "../../../shared/application/dev/question-round.ts";
import { reviewLine, reviewSource } from "../../../shared/application/dev/source-review.ts";
import type { SourceReviewOutcome } from "../../../shared/application/dev/source-review.ts";
import {
  codeFolder, dateOf, inputCode, inputText, openLine, plural, problemLines, sourceSelfCheck,
  SourceWriteFailure, sourceWriter, warningLines,
} from "../../../shared/application/dev/source-step.ts";
import { resolveCheckouts } from "../../../shared/application/dev/resolve-checkouts.ts";
import { buildOutputsOf, repositoryPacks } from "../../../shared/application/dev/find-repo-pack.ts";
import { rootedShell } from "../../../shared/application/dev/rooted-shell.ts";
import { numberQuestions, parseDecisions, parseOpenQuestions } from "../../../shared/domain/dev/questions.ts";
import type { Decision, Question } from "../../../shared/domain/dev/questions.ts";
import { parsePlanSource } from "../../../shared/domain/dev/spec-format.ts";
import type { ChangeKind } from "../../../shared/domain/dev/spec-format.ts";
import { CHANGE_ANSWER_SCHEMA, checkChangeAnswer, criterionId, pinOnlyKnown } from "../domain/change-answer.ts";
import { changeFileName, originLines, renderChange, reproFileName, sectionBody } from "../domain/change-render.ts";
import { CHANGE_DECISIONS_SECTION, CHANGE_QUESTIONS_SECTION, EVIDENCE_HEADING, ORIGIN_HEADING, SUSPECTED_CAUSE } from "../domain/markers.ts";
import { noPrecedents, precedentsLine, recallQuery } from "../../../shared/application/dev/step-precedents.ts";
import type { StepPrecedents } from "../../../shared/application/dev/step-precedents.ts";
import { runDevSpec } from "../../dev-spec/application/run-dev-spec.ts";
import { buildChangePrompt } from "./change-material.ts";
import type { ChangePromptInput } from "./change-material.ts";
import { factLines, pickCommand, readOrigin, reproFile, runEvidence, runStop } from "./evidence.ts";
import type { EvidenceTarget } from "./evidence.ts";
import { targetedCommand } from "./markers.ts";
import {
  DEV_CHANGE_NEXT, FEATURE_LINE, ROUTED_TO_SPEC, answerBriefQuestions, briefBlockedUnanswered, briefKeepsKind, deniedNothingWritten, evidenceLine,
  invalidKind, mustNotChangeLine, nameTheKind, newBriefNeedsOrigin, newPromiseKept, briefRefusedTwice, briefRendererDefect,
  reproNotWritten, runIsForBugOrPerf, specExists, briefStillBlocking, titleNamesNoKind, unknownTest,
} from "./messages.ts";
import { cannotBeReadNothingWritten, specNotWrittenAnswersKept, decisionsThisRun } from "../../dev-spec/application/messages.ts";
import { PERMISSION_GATE_OFF } from "../../../shared/application/dev/messages.ts";
import { answerDidNotParse } from "../../../shared/application/agents/messages.ts";
import { errorText, firstLineOf } from "../../../shared/domain/error-text.ts";

export interface DevChangeInputs { code?: unknown; kind?: unknown; run?: unknown; text?: unknown }
export interface DevChangeDeps {
  files: Files; shell: Pick<Shell, "run">; config: Pick<ConfigStore, "readValue">; index: CodeIndex;
  llm: Pick<Llm, "extract" | "act" | "permissionGateEnabled">; human: HumanInput; log: Logger; clock: () => Date;
  /** The shared memory's code-triggered recall (T1); absent, nothing is recalled. */
  precedents?: StepPrecedents;
  /** The route of the brief reviewer's act to a cheaper or stronger profile (shared/application/agents/route-agent.ts actRoute);
   *  absent, the act runs on the crew's profile. */
  route?: ActRoute;
}

const STEP = "dev-change";
const KINDS: readonly ChangeKind[] = ["bug", "refactor", "perf"];
const HEADINGS = { questions: CHANGE_QUESTIONS_SECTION, decisions: CHANGE_DECISIONS_SECTION };

type Drafted = { feature: true } | { feature: false; text: string; open: Question[]; unknown: string[] };

/** The last segment of a qualified name (`AccountTests.loads` → `loads`, `a/b.ts::loads` → `loads`), or a path's
 *  file name whole (`tests/a.test.ts` → `a.test.ts`). */
function lastSegment(name: string): string {
  const tail = name.split(/::|#/).filter((s) => s !== "").pop() ?? name;
  const parts = /[/\\]/.test(tail) ? tail.split(/[/\\]/) : tail.split(".");
  return parts.filter((s) => s !== "").pop() ?? tail;
}

/** What qualifies the last segment of a name: the pieces before it (`a/b.ts::C::m` → `a/b.ts`, `C`; `N.C.m` → `N.C`).
 *  `null` for a name that is a path (its last segment is its file name, nothing qualifies it). */
function qualifiers(name: string): string[] | null {
  const pieces = name.split(/::|#/).filter((s) => s !== "");
  const tail = pieces.pop() ?? name;
  if (/[/\\]/.test(tail)) return null;
  const dots = tail.split(".").filter((s) => s !== "");
  dots.pop();
  return dots.length > 0 ? [...pieces, dots.join(".")] : pieces;
}

/** True when one qualifier names the entry's file: its path (`tests/a.test.ts`, or its end), or a dotted part equal to
 *  the file's stem (`Bank.AccountTests` for `tests/AccountTests.cs`, `tests.test_a.TestA` for `tests/test_a.py`). */
function qualifiesFile(quals: readonly string[], path: string): boolean {
  const base = path.slice(path.lastIndexOf("/") + 1);
  const stem = base.split(".")[0];
  return quals.some((q) => /[/\\]/.test(q)
    ? path === q.replace(/\\/g, "/") || path.endsWith(`/${q.replace(/\\/g, "/")}`)
    : q.split(".").includes(stem));
}

/**
 * True when the inventory shows a test of that name: an entry named so, a file of that path or name, or - for a
 * qualified name - an entry named by its last segment in a file its qualifier names (`AccountTests.loads` is known from
 * `tests/AccountTests.cs`, never from a `loads` another class's file holds). Never a part of a name: `Account` does not
 * show `AccountTests.never_written`.
 */
export const knownIn = (inventory: Pick<BriefInventory, "entries">) => (name: string): boolean => {
  const segment = lastSegment(name);
  const quals = qualifiers(name);
  return inventory.entries.some((e) =>
    e.name === name || name === e.path || name === e.path.slice(e.path.lastIndexOf("/") + 1)
    || (segment !== name && e.name === segment && (quals === null || qualifiesFile(quals, e.path))));
};

export async function runDevChange(input: DevChangeInputs, deps: DevChangeDeps): Promise<string> {
  // 1. Inputs and checkout.
  const code = inputCode(STEP, input.code);
  if (typeof code !== "string") return code.refused;
  const kindIn = inputText(STEP, "kind", input.kind);
  if (typeof kindIn !== "string" || (kindIn !== "" && !KINDS.includes(kindIn as ChangeKind))) return invalidKind(STEP);
  const given = inputText(STEP, "run", input.run);
  if (typeof given !== "string") return given.refused;
  const typed = inputText(STEP, "text", input.text);
  if (typeof typed !== "string") return typed.refused;
  const checkouts = await resolveCheckouts(STEP, deps.shell, deps.files);
  if ("refused" in checkouts) return checkouts.refused;
  const ctx = await loadDevContext(deps);
  const repositories = await repositoryPacks(deps.files, checkouts, ctx.warnings);
  const folder = await codeFolder(STEP, deps.files, ctx.work, code);
  if ("refused" in folder) return folder.refused;

  // 2. One source per code; an existing brief is revised, its kind kept.
  if (folder.names.includes(`SPEC-${code}.md`)) {
    return specExists(STEP, folder.shown, code);
  }
  const brief = folder.file(changeFileName(code));
  let existing: string | null = null;
  if (folder.names.includes(changeFileName(code))) {
    try {
      existing = await deps.files.read(brief.vfs);
    } catch (e) {
      return cannotBeReadNothingWritten(STEP, brief.shown, firstLineOf(e));
    }
  }
  const fileKind = existing === null ? undefined : parsePlanSource(existing, "change").changeKind;
  if (existing !== null && fileKind === undefined) return titleNamesNoKind(STEP, brief.shown);
  if (fileKind !== undefined && kindIn !== "" && kindIn !== fileKind) {
    return briefKeepsKind(STEP, brief.shown, fileKind, kindIn);
  }
  const kind = (fileKind ?? kindIn) as ChangeKind | "";
  if (kind === "") return nameTheKind(STEP, code);
  if (given !== "" && kind === "refactor") return runIsForBugOrPerf(STEP);

  // 3. The origin (a new brief) or the request (a revision).
  let originText = "";
  let originFrom = "";
  let originRepository: string | undefined;
  let request = "";
  if (existing === null) {
    if (typed === "") return newBriefNeedsOrigin(STEP, code, kind);
    const origin = await readOrigin(STEP, deps, typed, repositories.map((r) => r.root));
    if ("refused" in origin) return origin.refused;
    originText = origin.text;
    originFrom = origin.from;
    originRepository = origin.repository;
  } else {
    request = typed;
    originText = sectionBody(existing, ORIGIN_HEADING).map((l) => l.replace(/^> ?/, "")).join("\n");
  }

  // 4. Evidence by running, before anything else is written.
  const today = dateOf(deps.clock());
  // In a folder of several (ADR 0054) each repository's own commands, or only those of the one the issue names.
  const targets: EvidenceTarget[] = repositories.length === 0
    ? [{ name: "", commands: ctx.pack?.pack.commands ?? {} }]
    : repositories.filter((r) => originRepository === undefined || r.root.name === originRepository)
      .map((r) => ({ name: r.root.name, commands: r.found?.pack.commands ?? {} }));
  let facts: string[] = existing === null ? [] : sectionBody(existing, EVIDENCE_HEADING).filter((l) => !l.startsWith(SUSPECTED_CAUSE));
  let ran: { command: string; seconds: number } | null = null;
  if (kind !== "refactor" && (existing === null || given !== "")) {
    const picked = await pickCommand(STEP, deps.llm, kind, given, originText, targets);
    if ("refused" in picked) return picked.refused;
    const denied = shellRuleGuard(stepRules("dev-change"))(picked.command);
    if (denied !== null) return deniedNothingWritten(STEP, denied);
    const root = repositories.find((r) => r.root.name === picked.target.name)?.root;
    const shell = root === undefined ? deps.shell : rootedShell(deps.shell, root);
    const evidence = await runEvidence(shell, picked.command, deps.clock);
    const result = root === undefined ? evidence : { ...evidence, command: targetedCommand(root.name, evidence.command) };
    const repro = folder.file(reproFileName(code));
    try {
      await deps.files.write(repro.vfs, reproFile(result, today));
    } catch (e) {
      return reproNotWritten(STEP, repro.shown, firstLineOf(e));
    }
    const stop = runStop(STEP, kind, result, repro.shown);
    if (stop !== null) return stop;
    facts = factLines(kind, result, reproFileName(code));
    ran = { command: result.command, seconds: result.seconds };
  }

  // 5. Inventory by code.
  const inventory = await briefInventory(deps.index, {
    phrases: briefPhrases(code, `${originText}\n${request}`),
    excluded: [ctx.work.folder, ...buildOutputsOf(ctx.pack?.pack ?? null, repositories)],
  });
  const inventoryText = renderBriefInventory(inventory);
  const warnings = [...ctx.warnings, ...inventory.warnings];
  const origin = existing === null ? originLines(originText, originFrom) : sectionBody(existing, ORIGIN_HEADING);
  // T1: the decisions and methods of earlier work on the same topic, before the draft; the same block in every ask.
  const recalled = await (deps.precedents ?? noPrecedents)("T1", recallQuery([code, kind, originText, request]));
  // The language of the free text (answer.language), read once: the same line in every ask.
  const language = await readLanguage(deps.config);

  // 6. Draft: checked, the unknown pins made unpinned, rendered, read back.
  const ask = async (prompt: ChangePromptInput, open: (q: ReturnType<typeof checkChangeAnswer>) => Question[], decisions: readonly Decision[]):
    Promise<{ ok: true; drafted: Drafted } | { ok: false; problems: string[] }> => {
    let problems: string[] = [];
    for (let attempt = 1; attempt <= 2; attempt++) {
      let value: unknown;
      try {
        value = await deps.llm.extract(buildChangePrompt(prompt, problems), CHANGE_ANSWER_SCHEMA);
      } catch (e) {
        problems = [answerDidNotParse(errorText(e))];
        continue;
      }
      const checked = checkChangeAnswer(value, kind);
      if (!checked.ok) { problems = checked.problems; continue; }
      if (checked.value.route === "feature") return { ok: true, drafted: { feature: true } };
      const pinned = pinOnlyKnown(checked.value, knownIn(inventory));
      const questions = open(checked);
      const text = renderChange({ code, kind, answer: pinned.answer, origin, facts, open: questions, decisions });
      const ids = pinned.answer.criteria.map((_, i) => criterionId(i));
      const self = sourceSelfCheck(text, "change", { code, ids, open: questions, decisions });
      if (self.length > 0) {
        deps.log.warn(briefRendererDefect(STEP, self[0]));
        problems = self;
        continue;
      }
      return { ok: true, drafted: { feature: false, text, open: questions, unknown: pinned.unknown } };
    }
    return { ok: false, problems };
  };
  const questionsOf = (decisions: readonly Decision[], kept: readonly Question[]) =>
    (c: ReturnType<typeof checkChangeAnswer>): Question[] => (c.ok ? numberQuestions(c.value.questions, decisions, kept) : [...kept]);

  const write = sourceWriter(deps.files, brief.vfs);
  const decisions0 = existing === null ? [] : parseDecisions(existing);
  const open0 = existing === null ? [] : parseOpenQuestions(existing, decisions0.map((d) => d.id));
  const factsText = facts.join("\n");

  let state: RoundState;
  let verb: string;
  try {
    if (existing !== null && request === "" && ran === null) {
      state = { text: existing, open: open0, decisions: decisions0 };
      verb = "read";
    } else {
      const asked = await ask({
        mode: existing === null ? "draft" : "revision", code, kind, origin: originText, facts: factsText, request,
        current: existing ?? "", decisions: decisions0, fresh: [], inventory: inventoryText, precedents: recalled.block,
        language,
      }, questionsOf(decisions0, open0), decisions0);
      if (!asked.ok) return [briefRefusedTwice(STEP), ...problemLines(asked.problems)].join("\n");
      if (asked.drafted.feature) {
        // A new brief goes on as a spec in the same run, over the same ports; a brief that exists keeps its code.
        if (existing !== null) {
          return newPromiseKept(STEP, brief.shown);
        }
        return [FEATURE_LINE.replace("{code}", code), await runDevSpec({ code, request: originText }, deps)].join("\n");
      }
      warnings.push(...asked.drafted.unknown.map(unknownTest));
      state = { text: asked.drafted.text, open: asked.drafted.open, decisions: decisions0 };
      await write(state.text);
      verb = existing === null ? "written" : "revised";
      deps.log.info(`${STEP}: ${brief.shown} ${verb}`);
    }

    // 7. Questions, fold, review - as /dev-spec.
    const fold = async (st: RoundState, fresh: readonly Decision[]): Promise<Folded> => {
      const r = await ask({
        mode: "fold", code, kind, origin: originText, facts: factsText, request: "", current: st.text,
        decisions: st.decisions, fresh, inventory: inventoryText, precedents: recalled.block, language,
      }, questionsOf(st.decisions, st.open), st.decisions);
      if (!r.ok) return { ok: false, problems: r.problems };
      if (r.drafted.feature) return { ok: false, problems: [ROUTED_TO_SPEC] };
      return { ok: true, text: r.drafted.text, open: r.drafted.open };
    };
    const round = { human: deps.human, today, label: `${STEP} ${code}`, headings: HEADINGS, write, fold };
    const first = await questionRound(state, round);
    state = first.state;
    warnings.push(...first.warnings);
    const made = [...first.made];
    let blocked = first.blocked;
    let review: SourceReviewOutcome | null = null;
    if (!blocked) {
      const ids = parsePlanSource(state.text, "change").ids.map((i) => i.id);
      review = await reviewSource(deps.llm, state, {
        mode: "change", whole: "brief", folder: folder.shown, fileShown: brief.shown, origin: originFrom,
        inventory: inventoryText, ids, headings: HEADINGS, language,
      }, write, deps.route);
      if (deps.llm.permissionGateEnabled() === false) warnings.push(PERMISSION_GATE_OFF);
      if (review.ran && review.added.length > 0) {
        state = review.state;
        const added = new Set(review.added);
        const second = await questionRound(state, round, (q) => added.has(q.id) && q.severity === "Blocking");
        state = second.state;
        warnings.push(...second.warnings);
        made.push(...second.made);
        blocked = second.blocked;
      }
    }

    // 8. The end message.
    const parsed = parsePlanSource(state.text, "change");
    const ids = parsed.ids.map((i) => i.id);
    const unpinned = parsed.mustNotChange.filter((r) => r.pinnedBy === null).length;
    const lines = [
      `${STEP}: ${brief.shown} ${verb} — ${kind}, ${plural(ids.length, "criterion", "criteria")} (${ids.join(", ") || "none"})`,
      ...(ran === null ? [] : [evidenceLine(ran.command, ran.seconds, `${folder.shown}/${reproFileName(code)}`)]),
      mustNotChangeLine(plural(parsed.mustNotChange.length, "row", "rows"), unpinned),
      decisionsThisRun(made.length === 0 ? "none" : made.map((d) => `${d.id} → ${d.answer}`).join("; ")),
      `open questions: ${openLine(state.open)}`,
      ...(review === null ? [] : [reviewLine(review)]),
      briefInventoryLine(inventory),
      ...[precedentsLine([recalled])].filter((l) => l !== ""),
      ...warningLines(warnings),
    ];
    const blockingLeft = state.open.filter((q) => q.severity === "Blocking");
    if (blocked) {
      lines.push(
        briefBlockedUnanswered(STEP, brief.shown),
        answerBriefQuestions(code, kind),
      );
    } else if (blockingLeft.length > 0) {
      lines.push(briefStillBlocking(blockingLeft.map((q) => q.id).join(", "), code, kind));
    } else {
      lines.push(DEV_CHANGE_NEXT.replace("{code}", code));
    }
    return lines.join("\n");
  } catch (e) {
    if (!(e instanceof SourceWriteFailure)) throw e;
    return specNotWrittenAnswersKept(STEP, brief.shown, e.message);
  }
}
