// The spec answers checkSpecAnswer and renderSpec are tested on, built from tests/fixtures/dev/spec/answer.json.
import { readFileSync } from "node:fs";

import type { SpecAnswer } from "../../../../src/crews/dev-spec/domain/spec-answer.ts";
import type { ProblemCheck } from "./spec-answer.assertions.ts";

const FIXTURE = new URL("../../../fixtures/dev/spec/answer.json", import.meta.url);

/** A valid answer, read afresh for each test so it may be changed. */
export const validSpec = (): SpecAnswer => JSON.parse(readFileSync(FIXTURE, "utf8")) as SpecAnswer;

export interface RefusedSpecCase {
  name: string;
  answer: () => SpecAnswer;
  problems: readonly ProblemCheck[];
}

/** Answers checkSpecAnswer refuses, and the problems it names for each. */
export const REFUSED_SPECS: readonly RefusedSpecCase[] = [
  {
    name: "a use case without actor, Where or scenario",
    answer: () => {
      const a = validSpec();
      a.useCases[0] = { ...a.useCases[0], actor: "", where: "", scenario: [] };
      return a;
    },
    problems: [{ is: "UC-01: no actor" }, { startsWith: "UC-01: no Where" }, { startsWith: "UC-01: the nominal scenario" }],
  },
  {
    name: "a rule applied to a use case that does not exist, or without origin",
    answer: () => {
      const a = validSpec();
      a.rules[0] = { ...a.rules[0], appliesTo: ["UC-02"], origin: "" };
      return a;
    },
    problems: [{ includes: "'UC-02' is no use case" }, { startsWith: "BR-01: no origin" }],
  },
  {
    name: "technical words, an unused term and a TBD without question",
    answer: () => {
      const a = validSpec();
      a.context = "The MemoryStore.prune() call in store.ts returns HTTP 404. TBD";
      a.vocabulary.push({ term: "tombstone", definition: "a removed entry" });
      a.questions = [];
      return a;
    },
    problems: [
      { startsWith: "business purity: a call" },
      { startsWith: "business purity: a file name" },
      { startsWith: "business purity: an HTTP" },
      { is: "vocabulary: 'tombstone' is used nowhere else" },
      { is: "a TBD in the body has no open question" },
    ],
  },
  {
    name: "a cell with '|' and a name on two lines",
    answer: () => {
      const a = validSpec();
      a.name = "Purge\ndes entrées";
      a.outOfScope[0].reason = "a | b";
      return a;
    },
    problems: [{ startsWith: "name:" }, { startsWith: "outOfScope 1: reason" }],
  },
];

/** Business words that hold a technical one inside, after an accented letter: none is a technical word. */
export const ACCENTED_BUSINESS_WORDS: ReadonlyArray<{ name: string; context: string }> = [
  { name: "accepts 'déclassé', which holds 'class' after an accented letter", context: "Un lot déclassé reste visible." },
  { name: "accepts 'réinterface', which holds 'interface' after an accented letter", context: "Le guichet se réinterface chaque soir." },
];

/** The valid spec with a term of the vocabulary that only its first open question names. */
export function specWithTermInQuestionOnly(): SpecAnswer {
  const spec = validSpec();
  spec.vocabulary.push({ term: "Avoir", definition: "a credit note that cancels part of an invoice" });
  return { ...spec, questions: spec.questions.map((q, i) => (i === 0 ? { ...q, question: "Are the avoirs of the period in the export?" } : q)) };
}

/** The open question and the decision the rendered spec carries. */
export const OPEN_Q2 = {
  id: "Q2", severity: "Blocking" as const, topic: "Pinned", question: "Is a pinned entry pruned?", impact: "BR-01",
  options: [{ label: "No", description: "a pinned entry stays whatever its age" }, { label: "Yes", description: "" }],
};
export const DECIDED_Q1 = { id: "Q1", question: "Does a prune with no cut-off refuse?", answer: "Refuse", date: "2026-10-24" };

/** The ids and statements of the valid answer. */
export const SPEC_IDS = [
  ["UC-01", "remove the entries saved before a cut-off"], ["BR-01", "a feedback entry stays whatever its age"],
];

/** The valid spec with `data` as its data rows. */
export const specWithData = (data: SpecAnswer["data"]): SpecAnswer => ({ ...validSpec(), data });

/** The valid spec whose first question has `options` as a model gives them (objects or plain strings). */
export function specWithOptions(options: unknown[]): SpecAnswer {
  const spec = validSpec();
  return { ...spec, questions: spec.questions.map((q, i) => (i === 0 ? { ...q, options: options as SpecAnswer["questions"][number]["options"] } : q)) };
}

/** The valid spec whose first question has `topic`. */
export function specWithTopic(topic: string): SpecAnswer {
  const spec = validSpec();
  return { ...spec, questions: spec.questions.map((q, i) => (i === 0 ? { ...q, topic } : q)) };
}

/** A French name of 89 characters, as a spec written in that language words it, and the name it is cut to at a word. */
const LONG_NAME = "Purge des entrées du journal plus anciennes que la date limite fixée par l'administrateur";
const CUT_NAME = "Purge des entrées du journal plus anciennes que la date limite fixée par…";

/** A spec whose name, first use case's or first rule's is LONG_NAME, `nameOf` reading it back cut to CUT_NAME. */
export const LONG_NAME_CASES: ReadonlyArray<{ name: string; answer: () => SpecAnswer; nameOf: (a: SpecAnswer) => string; expected: string }> = [
  { name: "the spec's name", answer: () => ({ ...validSpec(), name: LONG_NAME }), nameOf: (a) => a.name, expected: CUT_NAME },
  {
    name: "a use case's name",
    answer: () => { const a = validSpec(); a.useCases[0].name = LONG_NAME; return a; }, nameOf: (a) => a.useCases[0].name, expected: CUT_NAME,
  },
  {
    name: "a rule's name",
    answer: () => { const a = validSpec(); a.rules[0].name = LONG_NAME; return a; }, nameOf: (a) => a.rules[0].name, expected: CUT_NAME,
  },
];
