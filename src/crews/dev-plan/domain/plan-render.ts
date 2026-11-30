// The renderer of /dev-plan: a checked PlanAnswer, the inventory behind its anchors and
// the review become the global plan `<P>-PLAN.md` and one sheet `<P>-PLAN-F<k>.md` per
// batch. Pure, no IO. It writes the plan's format - headings, table headers, the box and
// TDD lines - which plan-format.ts and sheet-facts.ts read back by the patterns of
// shared/domain/dev/markers.ts. It never checks the answer: checkPlanAnswer did.

import { BLOCKED_STATE, REPOSITORY_LABEL } from "../../../shared/domain/dev/markers.ts";
import { DESIGN_RULE_IDS } from "../../../shared/domain/dev/design-rules.ts";
import { packValue } from "../../../shared/domain/dev/repo-pack.ts";
import type { RepoPack } from "../../../shared/domain/dev/repo-pack.ts";
import type { ReviewAnswer, ReviewRow } from "../../../shared/domain/dev/review-answer.ts";
import type { ChangeKind, SourceId, SourceKind } from "../../../shared/domain/dev/spec-format.ts";
import {
  ASSUMPTIONS_SECTION, ASSUMPTIONS_TABLE_HEAD, BUILD_STEP, DECISIONS_SECTION, OPEN_TDD_LINE, STEP_TESTS_TABLE_HEAD,
} from "../../../shared/domain/dev/markers.ts";
import type { InventoryEntry } from "./inventory-model.ts";
import {
  ANCHORS_HEADER, DESIGN_HEADER, PLAN_DESIGN_SECTION, PLAN_QUESTIONS_SECTION, PLAN_SUMMARY_SECTION, QUESTIONS_HEADER, SUMMARY_HEADER,
  TRACE_HEADER, testPolicyBlock,
} from "./markers.ts";
import {
  ANCHORS_LEAD, BUILD_STEP_BODY, DECLARATIVE_LEAD, NOT_IN_THE_PACK, NO_PACK_TAIL, TDD_PREAMBLE, blockedByQuestion, reviewMajor,
} from "./messages.ts";
import type { AnchorRef, ElementLayer, PlanAnswer, PlanBatch, PlanStep } from "./plan-answer.ts";

export interface RenderInput {
  prefix: string;                 // "PRUNE"
  sourceShown: string;            // "workbench/prune/SPEC-prune.md"
  kind: SourceKind; changeKind?: ChangeKind;
  sourceIds: readonly SourceId[]; // for titles in ## 2. Traceability
  repo: RepoLines;
  /** The repositories of a folder of several, each with its own pack's lines (ADR 0054); absent or [] in one checkout. */
  repositories?: ReadonlyArray<RepoLines & { name: string }>;
  inventory: ReadonlyMap<string, InventoryEntry>; // ref → entry
  answer: PlanAnswer;             // checked
  review: ReviewAnswer | null;    // null before the review
  date: string;                   // "2026-10-22"
}
export interface RepoLines { commands: string; layout: string } // the two Scope lines' text after their label
export interface RenderedPlan { plan: { name: string; text: string }; sheets: Array<{ name: string; text: string }> }

const NONE_DASH = "—";
const COMMAND_KEYS = ["restore", "build", "build_test", "test_class", "test", "test_project", "test_integration"];
const LAYOUT_KEYS = ["domain", "application", "infrastructure", "tests"];
const LAYER_LABELS: ReadonlyArray<[ElementLayer, string]> = [
  ["domain", "**Domain**"], ["application", "**Application**"], ["adapter", "**Adapters**"], ["test", "**Tests**"],
];
const FAMILY_RANK: Record<string, number> = { BR: 0, CH: 1, UC: 2 };

const noDot = (text: string): string => text.replace(/\.+$/, "");
const code = (text: string): string => `\`${text}\``;
const row = (cells: readonly string[]): string => `| ${cells.join(" | ")} |`;
/** Free text of a review or a decision: the classification labels lose their capital (L4-Q06). */
const unlabelled = (text: string): string =>
  text.replace(/Non-applicable rules/g, "non-applicable rules").replace(/Applied rules/g, "applied rules");

function rankId(id: string): [number, number] {
  const [family, number] = id.split("-");
  return [FAMILY_RANK[family] ?? 3, Number(number)];
}

/** The ids of a batch's tests: BR/CH by family then number, then " / ", then UC. */
function idsCell(ids: Iterable<string>): string {
  const sorted = [...new Set(ids)].sort((a, b) => {
    const [fa, na] = rankId(a);
    const [fb, nb] = rankId(b);
    return fa !== fb ? fa - fb : na - nb;
  });
  const rules = sorted.filter((id) => !id.startsWith("UC-"));
  const cases = sorted.filter((id) => id.startsWith("UC-"));
  const sides = [rules.join(", "), cases.join(", ")].filter((s) => s !== "");
  return sides.length === 0 ? NONE_DASH : sides.join(" / ");
}

const batchIds = (b: PlanBatch): string => idsCell(b.steps.flatMap((s) => s.tests.flatMap((t) => t.ids)));
const blocks = (parts: ReadonlyArray<string | null>): string => `${parts.filter((p): p is string => p !== null).join("\n\n")}\n`;

// ---- the review --------------------------------------------------------------------

interface ReviewPlacement {
  blocked: boolean;
  questions: Array<{ n: number; row: ReviewRow }>; // § 4 of the global plan: Blocking, then plan-level Major
  majors: (batch: string) => ReviewRow[];
}

function placeReview(review: ReviewAnswer | null): ReviewPlacement {
  const rows = review?.rows ?? [];
  const blocking = rows.filter((r) => r.severity === "Blocking");
  const planMajor = rows.filter((r) => r.severity === "Major" && r.target === "plan");
  return {
    blocked: blocking.length > 0,
    questions: [...blocking, ...planMajor].map((r, i) => ({ n: i + 1, row: r })),
    majors: (batch) => rows.filter((r) => r.severity === "Major" && r.target === batch),
  };
}

// ---- repoLines ---------------------------------------------------------------------

/** The `- **Commands**:` and `- **Layout**:` texts from the pack (null: no pack), and the keys absent. */
export function repoLines(pack: RepoPack | null, packShown: string | null): RepoLines & { absent: string[] } {
  const absent: string[] = [];
  const tail = pack === null
    ? NO_PACK_TAIL
    : ` — from ${code(packShown ?? ".orkeon/repo.yaml")}`;
  const valueOf = (key: string): string | undefined => {
    const v = pack === null ? undefined : packValue(pack, key);
    const text = typeof v === "string" ? v.trim() : undefined;
    if (text === undefined || text === "") { absent.push(key); return undefined; }
    return text;
  };
  const commands = COMMAND_KEYS.map((k) => {
    const v = valueOf(`commands.${k}`);
    return v === undefined ? `${k} ${NOT_IN_THE_PACK}` : `${k} ${code(v)}`;
  });
  const layout = LAYOUT_KEYS.flatMap((k) => {
    const v = valueOf(`layout.${k}`);
    return v === undefined ? [] : [`${k} ${code(v)}`];
  });
  return {
    commands: `${commands.join(" · ")}${tail}`,
    layout: `${layout.length === 0 ? NOT_IN_THE_PACK : layout.join(" · ")}${tail}`,
    absent,
  };
}

// ---- the global plan ---------------------------------------------------------------

/** The Commands and Layout lines of the scope: the pack's, or one pair per repository of a folder of several. */
function repositoryScope(input: RenderInput): string[] {
  const repositories = input.repositories ?? [];
  if (repositories.length === 0) return [`- **Commands**: ${input.repo.commands}`, `- **Layout**: ${input.repo.layout}`];
  return repositories.flatMap((r) => [`- **Commands** (${r.name}/): ${r.commands}`, `- **Layout** (${r.name}/): ${r.layout}`]);
}

function globalPlan(input: RenderInput, sheetNames: readonly string[], review: ReviewPlacement): string {
  const { answer: a, prefix: p } = input;
  const ids = (b: PlanBatch): string => batchIds(b);
  const deps = (b: PlanBatch): string => (b.dependsOn.length === 0 ? NONE_DASH : b.dependsOn.join(", "));
  const state = review.blocked ? BLOCKED_STATE : "open";
  const batchBlocks = a.batches.map((b, k) => [
    `### Batch F${k + 1} — ${b.name} — ${state}`,
    ...(b.repository === "" ? [] : [`${REPOSITORY_LABEL}${b.repository}`]),
    ...b.steps.map((s, j) => `- [ ] ${j + 1}. ${s.title}`),
    `- [ ] ${b.steps.length + 1}. ${BUILD_STEP} — scope: ${b.buildScope}`,
  ].join("\n"));

  const entry = (ref: string): InventoryEntry | undefined => input.inventory.get(ref);
  const reuse = a.reuse.map((ref) => {
    const e = entry(ref);
    return e === undefined ? code(ref) : `${code(`${e.path}:${e.line}`)} (${e.name})`;
  });
  const listOrNone = (items: readonly string[]): string => (items.length === 0 ? "none" : items.join("; "));
  const na = DESIGN_RULE_IDS.flatMap((id) => a.nonApplicable.filter((n) => n.id === id).map((n) => `${id}: N/A — ${n.reason}`));
  const sourceLine = input.kind === "change"
    ? `- **Change**: ${code(input.sourceShown)} (${code(input.changeKind ?? "change")})`
    : `- **Spec**: ${code(input.sourceShown)}`;
  const scope = [
    sourceLine,
    `- **Layers**: ${a.layers.join(", ")}`,
    `- **Reuse**: ${listOrNone(reuse)}`,
    `- **Out of scope**: ${listOrNone(a.outOfScope)}`,
    `- **Assumptions**: ${listOrNone(a.assumptions)}`,
    ...repositoryScope(input),
    `- **Non-applicable rules**: ${na.length === 0 ? "none" : na.join("; ")}`,
  ].join("\n");

  const carriers = (id: string): string => {
    const batches = a.batches.flatMap((b, k) => (b.steps.some((s) => s.tests.some((t) => t.ids.includes(id))) ? [`F${k + 1}`] : []));
    return batches.length === 0 ? NONE_DASH : batches.join(", ");
  };
  const trace = [
    TRACE_HEADER,
    "|----|---------------|-------|",
    ...input.sourceIds.map((s) => {
      const owners = a.traceability.find((t) => t.id === s.id)?.owners ?? [];
      return row([`${s.id} — ${s.title}`, owners.length === 0 ? NONE_DASH : owners.map(code).join(" + "), carriers(s.id)]);
    }),
  ].join("\n");
  const design = [
    DESIGN_HEADER,
    "|-----|------------------|-------------------------------|-------------|-------|",
    ...a.design.map((d) => row([d.ids.join(", "), code(d.aggregate), d.invariant, d.consistency, `F${d.batch}`])),
  ].join("\n");
  const questions = review.questions.length === 0 ? null : [
    QUESTIONS_HEADER,
    "|---|----------|----------|----------|",
    ...review.questions.map(({ n, row: r }) => row([String(n), r.severity, unlabelled(r.question), unlabelled(r.evidence)])),
  ].join("\n");

  return blocks([
    `# ${p}-PLAN — ${a.feature}`,
    `> From ${code(input.sourceShown)}. Sheets: ${sheetNames.map(code).join(", ")}.`,
    PLAN_SUMMARY_SECTION,
    [
      SUMMARY_HEADER,
      "|-------|--------|-----|------------|--------|",
      ...a.batches.map((b, k) => row([`F${k + 1}`, b.intent, ids(b), deps(b), b.reason])),
    ].join("\n"),
    ...batchBlocks,
    "## 1. Scope",
    scope,
    "## 2. Traceability",
    trace,
    PLAN_DESIGN_SECTION,
    design,
    questions === null ? null : PLAN_QUESTIONS_SECTION,
    questions,
  ]);
}

// ---- a batch sheet -----------------------------------------------------------------

type Column = "tests" | "doubles" | "production";

/** A path of a batch as its sheet writes it: relative to the batch's repository when it names one (ADR 0054), the
 *  commands of the batch running there; the repository's own folder is `.`. */
export function inRepository(repository: string, path: string): string {
  if (repository === "") return path;
  const p = path.replace(/^\.\/+/, "").replace(/\/+$/, "");
  if (p === repository) return ".";
  return p.startsWith(`${repository}/`) ? p.slice(repository.length + 1) : path;
}

function anchorText(a: AnchorRef, column: Column, inventory: ReadonlyMap<string, InventoryEntry>, repository: string): string {
  const local = (path: string): string => inRepository(repository, path);
  if (a.kind === "create") return `${code(local(a.path ?? ""))} — to create`;
  const member = a.member === undefined || a.member === "" ? null : a.member;
  if (a.kind === "existing") {
    const base = `${code(local(a.path ?? ""))} — existing`;
    if (column === "tests" || member === null) return base;
    return column === "doubles" ? `${base} (${code(member)} to add)` : `${base} — ${code(member)}`;
  }
  const e = a.ref === undefined ? undefined : inventory.get(a.ref);
  const at = code(e === undefined ? (a.ref ?? "") : `${local(e.path)}:${e.line}`);
  if (column === "tests") return `${at} — existing`;
  if (member === null) return at;
  return column === "doubles" ? `${at} (${code(member)} to add)` : `${at} — ${code(member)}`;
}

function anchorCell(anchors: readonly AnchorRef[], column: Column, inventory: ReadonlyMap<string, InventoryEntry>, repository: string): string {
  return anchors.length === 0 ? NONE_DASH : anchors.map((a) => anchorText(a, column, inventory, repository)).join("; ");
}

function stepBlocks(s: PlanStep, j: number, repository: string): string[] {
  const table = [
    `### Step ${j + 1} — ${s.title}`,
    ...STEP_TESTS_TABLE_HEAD,
    ...s.tests.map((t, m) => row([String(m + 1), code(t.name), t.level, code(inRepository(repository, t.project)), t.ids.length === 0 ? NONE_DASH : t.ids.join(", ")])),
  ].join("\n");
  const note = s.note === "" ? [] : [s.note.split("\n").map((l) => l.trimEnd()).join("\n")];
  return [table, ...note, OPEN_TDD_LINE];
}

function sheet(input: RenderInput, b: PlanBatch, k: number, review: ReviewPlacement): string {
  const p = input.prefix;
  const id = `F${k + 1}`;
  const source = input.kind === "change" ? "Change" : "Spec";
  const deps = b.dependsOn.length === 0 ? "[none]" : b.dependsOn.join(", ");
  const applied = DESIGN_RULE_IDS.filter((r) => b.design.appliedRules.includes(r));

  const blockedBy = review.blocked
    ? review.questions
      .filter(({ row: r }) => r.severity === "Blocking" && (r.target === id || r.target === "plan"))
      .map(({ n }) => blockedByQuestion(n, p, input.date))
    : [];
  const decisions = [
    ...blockedBy,
    ...b.decisions.map((d) => `- ${input.date} — ${unlabelled(d)}`),
    ...review.majors(id).map((r) =>
      reviewMajor(input.date, unlabelled(r.question), unlabelled(noDot(r.evidence)))),
  ];

  const s = b.steps.length;
  const elements = LAYER_LABELS.flatMap(([layer, label]) => {
    const items = b.elements.filter((e) => e.layer === layer);
    return items.length === 0 ? [] : [label, ...items.map((e) => `- ${code(e.signature)} — ${e.rule}`)];
  });
  const anchors = [
    ANCHORS_HEADER,
    "|------|----------------------|-----------------------------|------------------------------|",
    ...b.steps.map((st, j) => row([
      `${j + 1} — ${st.title}`,
      anchorCell(st.anchors.tests, "tests", input.inventory, b.repository),
      anchorCell(st.anchors.doubles, "doubles", input.inventory, b.repository),
      anchorCell(st.anchors.production, "production", input.inventory, b.repository),
    ])),
    row([`${s + 1} — ${BUILD_STEP}`, NONE_DASH, NONE_DASH, NONE_DASH]),
  ].join("\n");
  const declarative = b.declarative.length === 0 ? "none" : noDot(b.declarative.join("; "));

  return blocks([
    `# ${p}-PLAN-${id} — ${b.name}`,
    `> Batch ${id} of ${code(`${p}-PLAN.md`)}. ${source}: ${code(input.sourceShown)}.`,
    `## Intent\n${noDot(b.intent)}. **Ids**: ${batchIds(b)}. **Depends on**: ${deps}` +
      (b.repository === "" ? "" : `\n${REPOSITORY_LABEL}${b.repository}`),
    [
      "## Design",
      "| Point | Decision |",
      "|-------|----------|",
      row(["Applied rules", applied.length === 0 ? NONE_DASH : applied.join(", ")]),
      row(["Owning aggregate", b.design.aggregate]),
      row(["Invariants", b.design.invariants]),
      row(["Consistency", b.design.consistency]),
      row(["Events", b.design.events]),
      row(["Access cost", b.design.accessCost]),
    ].join("\n"),
    decisions.length === 0 ? null : [DECISIONS_SECTION, ...decisions].join("\n"),
    ["## TDD sequence", ...TDD_PREAMBLE, `${DECLARATIVE_LEAD}: ${declarative}.`].join("\n"),
    ...b.steps.flatMap((st, j) => stepBlocks(st, j, b.repository)),
    `### Step ${s + 1} — ${BUILD_STEP}\n${BUILD_STEP_BODY}`,
    testPolicyBlock(noDot(b.testPolicy.fast), noDot(b.testPolicy.integration), noDot(b.testPolicy.notRun)),
    ["## Code elements", ...elements].join("\n"),
    `## Anchors\n${ANCHORS_LEAD}`,
    anchors,
    [ASSUMPTIONS_SECTION, ...ASSUMPTIONS_TABLE_HEAD].join("\n"),
  ]);
}

export function renderPlan(input: RenderInput): RenderedPlan {
  const review = placeReview(input.review);
  const sheetNames = input.answer.batches.map((_, k) => `${input.prefix}-PLAN-F${k + 1}.md`);
  return {
    plan: { name: `${input.prefix}-PLAN.md`, text: globalPlan(input, sheetNames, review) },
    sheets: input.answer.batches.map((b, k) => ({ name: sheetNames[k], text: sheet(input, b, k, review) })),
  };
}
