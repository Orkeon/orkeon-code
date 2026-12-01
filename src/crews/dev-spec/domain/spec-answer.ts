// The model's spec as JSON: the schema it is extracted into, and the check that turns the extraction into a
// SpecAnswer or the list of what is wrong with it. The self-check of the harness's spec template, as code: a use
// case has an actor, an intent, a `Where` and a short scenario; a rule is one testable line with an origin and a
// severity, applied to use cases that exist; every vocabulary term is used; a TBD has its open question; nothing
// technical is named; every cell fits its table. Ids are code's: UC-nn and BR-nn by position. Pure, no IO.
import type { Checked } from "../../../shared/domain/agents/charter.ts";
import { MAX_QUESTIONS, QUESTION_SCHEMA, breaksCell, draftQuestionProblems, tidyOptions, tidyTopic } from "../../../shared/domain/dev/questions.ts";
import type { DraftQuestion } from "../../../shared/domain/dev/questions.ts";
import { cutAtWord } from "../../../shared/domain/dev/cut-at-word.ts";
import { NO_CONTEXT, NO_SUMMARY, NO_USE_CASE, OVERVIEW_IS_FLOWCHART, TECHNICAL, appliesToNamesIds, appliesToUnknown, businessPurity, cellSpansLines, dataImportanceIs, dataSourceIs, fieldSpansLines, noActor, noIntent, noOrigin, noWhere, scenarioSteps, severityIs, termUsedNowhere, tooManyRows, tooManyRules, tooManyUseCases } from "./messages.ts";
import {
  ANSWER_NOT_AN_OBJECT as NOT_AN_OBJECT, idNameOneLine, nameOneLine, rowIsEmpty, statementOneLine, TBD_WITHOUT_QUESTION, tooManyQuestions,
} from "../../../shared/domain/dev/messages.ts";

export interface SpecUseCase {
  name: string; actor: string; intent: string; frequency: string; where: string;
  scenario: string[]; variants: string; errors: string; outcome: string;
}
export type RuleSeverity = "blocking" | "warning" | "informational";
export interface SpecRule { name: string; statement: string; origin: string; severity: RuleSeverity; appliesTo: string[]; example: string }
export type SpecDatum = { datum: string; description: string; source: string; importance: string };
export type SpecTransition = { state: string; event: string; next: string; condition: string };
export interface SpecAnswer {
  name: string; summary: string; context: string;
  vocabulary: Array<{ term: string; definition: string }>;
  /** The lines of a mermaid flowchart, without the fence; "" when the feature has no branch nor lifecycle. */
  overview: string;
  useCases: SpecUseCase[]; rules: SpecRule[]; data: SpecDatum[]; states: SpecTransition[];
  crossCutting: string[];
  relations: Array<{ upstream: string; downstream: string }>;
  outOfScope: Array<{ exclusion: string; reason: string }>;
  assumptions: Array<{ assumption: string; validatedBy: string }>;
  questions: DraftQuestion[];
}

const RULE_SEVERITIES: readonly RuleSeverity[] = ["blocking", "warning", "informational"];
const DATA_SOURCES = ["entered", "computed", "imported", "catalogue"] as const;
const DATA_IMPORTANCE = ["essential", "secondary", "expert"] as const;
export const MAX_USE_CASES = 12;
export const MAX_RULES = 24;
export const MAX_SCENARIO_STEPS = 7;
const MAX_NAME_CHARS = 80;
const MAX_STATEMENT_CHARS = 200;
const MAX_LIST = 20;

const str = { type: "string" };
const strings = { type: "array", items: str };
const table = (keys: readonly string[]): object => ({
  type: "array",
  items: { type: "object", properties: Object.fromEntries(keys.map((k) => [k, str])), required: [...keys] },
});

export const SPEC_ANSWER_SCHEMA: object = {
  type: "object",
  properties: {
    name: str, summary: str, context: str,
    vocabulary: table(["term", "definition"]),
    overview: str,
    useCases: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: str, actor: str, intent: str, frequency: str, where: str, scenario: strings,
          variants: str, errors: str, outcome: str,
        },
        required: ["name", "actor", "intent", "frequency", "where", "scenario", "variants", "errors", "outcome"],
      },
    },
    rules: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: str, statement: str, origin: str, severity: { type: "string", enum: [...RULE_SEVERITIES] },
          appliesTo: strings, example: str,
        },
        required: ["name", "statement", "origin", "severity", "appliesTo", "example"],
      },
    },
    data: table(["datum", "description", "source", "importance"]),
    states: table(["state", "event", "next", "condition"]),
    crossCutting: strings,
    relations: table(["upstream", "downstream"]),
    outOfScope: table(["exclusion", "reason"]),
    assumptions: table(["assumption", "validatedBy"]),
    questions: { type: "array", items: QUESTION_SCHEMA },
  },
  required: [
    "name", "summary", "context", "vocabulary", "overview", "useCases", "rules", "data", "states", "crossCutting",
    "relations", "outOfScope", "assumptions", "questions",
  ],
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const textList = (v: unknown): string[] => list(v).map(text).filter((t) => t !== "");

function rows<K extends string>(v: unknown, keys: readonly K[]): Array<Record<K, string>> {
  return list(v).map((item) => {
    const o = isObject(item) ? item : {};
    return Object.fromEntries(keys.map((k) => [k, text(o[k])])) as Record<K, string>;
  });
}

/** `value` in lower case when it is one of `allowed`, none otherwise: a column the model filled with a word of its own
 *  is left empty, which the template allows, instead of costing a second call. */
const oneOf = (value: string, allowed: readonly string[]): string => (allowed.includes(value.toLowerCase()) ? value.toLowerCase() : "");

/** The value read leniently: every field present, strings trimmed, missing lists empty. */
function readSpecAnswer(value: unknown): SpecAnswer {
  const o = isObject(value) ? value : {};
  return {
    name: text(o.name).replace(/\s*—\s*/g, " - "), summary: text(o.summary), context: text(o.context),
    vocabulary: rows(o.vocabulary, ["term", "definition"]),
    overview: typeof o.overview === "string" ? o.overview.trim() : "",
    useCases: list(o.useCases).map((u) => {
      const x = isObject(u) ? u : {};
      return {
        name: text(x.name), actor: text(x.actor), intent: text(x.intent), frequency: text(x.frequency),
        where: text(x.where), scenario: textList(x.scenario), variants: text(x.variants), errors: text(x.errors),
        outcome: text(x.outcome),
      };
    }),
    rules: list(o.rules).map((r) => {
      const x = isObject(r) ? r : {};
      return {
        name: text(x.name), statement: text(x.statement), origin: text(x.origin),
        severity: text(x.severity).toLowerCase() as RuleSeverity, appliesTo: textList(x.appliesTo), example: text(x.example),
      };
    }),
    data: rows(o.data, ["datum", "description", "source", "importance"]).map((d) => ({
      ...d, source: oneOf(d.source, DATA_SOURCES), importance: oneOf(d.importance, DATA_IMPORTANCE),
    })),
    states: rows(o.states, ["state", "event", "next", "condition"]),
    crossCutting: textList(o.crossCutting),
    relations: rows(o.relations, ["upstream", "downstream"]),
    outOfScope: rows(o.outOfScope, ["exclusion", "reason"]),
    assumptions: rows(o.assumptions, ["assumption", "validatedBy"]),
    questions: list(o.questions).map((q) => {
      const x = isObject(q) ? q : {};
      return {
        severity: text(x.severity), topic: tidyTopic(text(x.topic)), question: text(x.question), impact: text(x.impact),
        options: tidyOptions(list(x.options)),
      };
    }),
  };
}

const oneLine = (t: string): boolean => !/[\r\n]/.test(t);
export const useCaseId = (k: number): string => `UC-${String(k + 1).padStart(2, "0")}`;
export const ruleId = (k: number): string => `BR-${String(k + 1).padStart(2, "0")}`;

/** Every text of the answer's body, but the overview (a flowchart's syntax) and the vocabulary. The questions are
 *  left out: a question is asked to a person, not specified, it may name what it is about, and the fold lists the
 *  ones the reviewer wrote, which no purity rule held. */
function bodyTexts(a: SpecAnswer): string[] {
  return [
    a.name, a.summary, a.context,
    ...a.useCases.flatMap((u) => [u.name, u.actor, u.intent, u.frequency, u.where, ...u.scenario, u.variants, u.errors, u.outcome]),
    ...a.rules.flatMap((r) => [r.name, r.statement, r.origin, r.example]),
    ...a.data.flatMap((d) => [d.datum, d.description]),
    ...a.states.flatMap((s) => [s.state, s.event, s.next, s.condition]),
    ...a.crossCutting,
    ...a.relations.flatMap((r) => [r.upstream, r.downstream]),
    ...a.outOfScope.flatMap((r) => [r.exclusion, r.reason]),
    ...a.assumptions.flatMap((r) => [r.assumption, r.validatedBy]),
  ];
}

/** The texts of an open question that may name a term of the vocabulary. */
function questionTexts(q: DraftQuestion): string[] {
  return [q.topic, q.question, q.impact, ...q.options.flatMap((o) => [o.label, o.description])];
}

function cellProblems(name: string, items: ReadonlyArray<Record<string, string>>, problems: string[]): void {
  items.forEach((row, i) => {
    for (const [key, value] of Object.entries(row)) {
      if (breaksCell(value)) { problems.push(cellSpansLines(name, i + 1, key)); return; }
    }
    if (Object.values(row).every((v) => v === "")) problems.push(rowIsEmpty(name, i + 1));
  });
}

/** The answer with each one-line name longer than MAX_NAME_CHARS cut at a word: a language that words a name longer
 *  than English would refuse the spec. A name is shown, never a key (ids are UC-nn and BR-nn): the cut breaks no
 *  reference, and a vocabulary term the cut drops is still checked. A name that breaks a line stays refused. */
function namesCut(a: SpecAnswer): SpecAnswer {
  const cut = (name: string): string => (oneLine(name) ? cutAtWord(name, MAX_NAME_CHARS) : name);
  return {
    ...a,
    name: cut(a.name),
    useCases: a.useCases.map((u) => ({ ...u, name: cut(u.name) })),
    rules: a.rules.map((r) => ({ ...r, name: cut(r.name) })),
  };
}

export function checkSpecAnswer(value: unknown): Checked<SpecAnswer> {
  if (!isObject(value)) return { ok: false, problems: [NOT_AN_OBJECT] };
  const a = namesCut(readSpecAnswer(value));
  const problems: string[] = [];

  if (a.name === "" || !oneLine(a.name) || a.name.includes("—")) {
    problems.push(nameOneLine(MAX_NAME_CHARS));
  }
  if (a.summary === "") problems.push(NO_SUMMARY);
  if (a.context === "") problems.push(NO_CONTEXT);

  if (a.useCases.length === 0) problems.push(NO_USE_CASE);
  if (a.useCases.length > MAX_USE_CASES) problems.push(tooManyUseCases(MAX_USE_CASES));
  a.useCases.forEach((u, i) => {
    const id = useCaseId(i);
    if (u.name === "" || !oneLine(u.name)) problems.push(idNameOneLine(id, MAX_NAME_CHARS));
    if (u.actor === "") problems.push(noActor(id));
    if (u.intent === "") problems.push(noIntent(id));
    if (u.where === "") problems.push(noWhere(id));
    if (u.scenario.length === 0 || u.scenario.length > MAX_SCENARIO_STEPS) {
      problems.push(scenarioSteps(id, MAX_SCENARIO_STEPS));
    }
    if ([u.actor, u.intent, u.frequency, u.where, ...u.scenario].some((t) => !oneLine(t))) problems.push(fieldSpansLines(id));
  });

  const ucIds = new Set(a.useCases.map((_, i) => useCaseId(i)));
  if (a.rules.length > MAX_RULES) problems.push(tooManyRules(MAX_RULES));
  a.rules.forEach((r, i) => {
    const id = ruleId(i);
    if (r.name === "" || !oneLine(r.name)) problems.push(idNameOneLine(id, MAX_NAME_CHARS));
    if (r.statement === "" || !oneLine(r.statement) || r.statement.length > MAX_STATEMENT_CHARS || r.statement.includes(" · ")) {
      problems.push(statementOneLine(id, MAX_STATEMENT_CHARS));
    }
    if (r.origin === "") problems.push(noOrigin(id));
    if (!RULE_SEVERITIES.includes(r.severity)) problems.push(severityIs(id));
    if (r.appliesTo.length === 0) problems.push(appliesToNamesIds(id));
    for (const t of r.appliesTo) {
      if (t !== "cross-cutting" && !ucIds.has(t)) problems.push(appliesToUnknown(id, t));
    }
  });

  cellProblems("vocabulary", a.vocabulary, problems);
  cellProblems("data", a.data, problems);
  cellProblems("states", a.states, problems);
  cellProblems("relations", a.relations, problems);
  cellProblems("outOfScope", a.outOfScope, problems);
  cellProblems("assumptions", a.assumptions, problems);
  for (const d of a.data) {
    if (d.source !== "" && !(DATA_SOURCES as readonly string[]).includes(d.source)) problems.push(dataSourceIs(d.datum, DATA_SOURCES.join(", ")));
    if (d.importance !== "" && !(DATA_IMPORTANCE as readonly string[]).includes(d.importance)) {
      problems.push(dataImportanceIs(d.datum, DATA_IMPORTANCE.join(", ")));
    }
  }
  for (const [name, n] of [["crossCutting", a.crossCutting.length], ["vocabulary", a.vocabulary.length], ["data", a.data.length]] as const) {
    if (n > MAX_LIST) problems.push(tooManyRows(name, MAX_LIST));
  }
  if (a.overview !== "" && (a.overview.includes("```") || !/^(flowchart|graph|stateDiagram)/.test(a.overview))) {
    problems.push(OVERVIEW_IS_FLOWCHART);
  }

  const body = bodyTexts(a).join("\n");
  // A term is used when the body or an open question names it: a term defined for what is still undecided is only in
  // its question (the purity checks still read the body alone).
  const lower = [body, ...a.questions.flatMap(questionTexts)].join("\n").toLowerCase();
  for (const v of a.vocabulary) {
    if (v.term !== "" && !lower.includes(v.term.toLowerCase())) problems.push(termUsedNowhere(v.term));
  }
  if (/\bTBD\b/.test(body) && a.questions.length === 0) problems.push(TBD_WITHOUT_QUESTION);
  for (const [pattern, what] of TECHNICAL) {
    const hit = bodyTexts(a).find((t) => pattern.test(t));
    if (hit !== undefined) problems.push(businessPurity(what, hit.slice(0, 60)));
  }

  if (a.questions.length > MAX_QUESTIONS) problems.push(tooManyQuestions(MAX_QUESTIONS));
  a.questions.forEach((q, i) => problems.push(...draftQuestionProblems(q, i + 1)));

  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: a };
}
