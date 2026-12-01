// The change briefs checkChangeAnswer and pinOnlyKnown are tested on.
import type { ChangeAnswer } from "../../../../src/crews/dev-change/domain/change-answer.ts";

/** A well-formed brief of any kind, `over` replacing some fields. */
export const good = (over: Partial<ChangeAnswer> = {}): ChangeAnswer => ({
  route: "change", name: "The map is read on every call", summary: "A second request reads the file again.",
  evidence: [], suspected: "", criteria: [{ name: "Read once", statement: "a second request reads no file within 5 ms", proof: "the reproduction turns green", severity: "blocking" }],
  mustNotChange: [{ behaviour: "an absent map gives an empty map", pinnedBy: "loads an absent map" }],
  scope: [], constraints: [], assumptions: [], questions: [], ...over,
});

export const KINDS = ["bug", "refactor", "perf"] as const;

/** A brief whose question a model gave with a long topic, a described option and a plain string one. */
export const RAW_QUESTION = {
  ...good(),
  questions: [{
    severity: "Major", topic: "Reload policy", question: "Does a changed file reload the map?", impact: "CH-01",
    options: [{ label: "Yes", description: "the map follows the file" }, "No"],
  }],
};

/** The question RAW_QUESTION reads as. */
export const TIDY_QUESTION = {
  severity: "Major", topic: "Reload polic", question: "Does a changed file reload the map?", impact: "CH-01",
  options: [{ label: "Yes", description: "the map follows the file" }, { label: "No", description: "" }],
};

/** A brief whose one criterion holds no number. */
export const NO_NUMBER = good({ criteria: [{ name: "Faster", statement: "a second request is faster", proof: "the timing", severity: "blocking" }] });

export interface RefusedAnswerCase {
  name: string;
  answer: ChangeAnswer;
  problem: RegExp;
}

/** Bug briefs refused, and the problem each is refused for. */
export const REFUSED_BUG_ANSWERS: readonly RefusedAnswerCase[] = [
  { name: "design words", answer: good({ summary: "Add a new class MapCache." }), problem: /^no design/ },
  { name: "a TBD without a question", answer: good({ summary: "The limit is TBD." }), problem: /TBD/ },
  { name: "a broken cell", answer: good({ mustNotChange: [{ behaviour: "a | b", pinnedBy: "" }] }), problem: /'\|'/ },
  { name: "no criterion", answer: good({ criteria: [] }), problem: /at least one/ },
];

/** A brief whose protected rows name a known test, an unknown one and none. */
export const THREE_PINS = good({
  mustNotChange: [{ behaviour: "x", pinnedBy: "`known test`" }, { behaviour: "y", pinnedBy: "ghost" }, { behaviour: "z", pinnedBy: "" }],
});

/** A French name of 87 characters, as a brief written in that language words it, and the name it is cut to at a word. */
const LONG_NAME = "La carte est relue à chaque appel alors que le fichier n'a pas changé depuis le dernier";
const CUT_NAME = "La carte est relue à chaque appel alors que le fichier n'a pas changé depuis…";

/** A brief whose name or first criterion's is LONG_NAME, `nameOf` reading it back cut to CUT_NAME. */
export const LONG_NAME_CASES: ReadonlyArray<{ name: string; answer: ChangeAnswer; nameOf: (a: ChangeAnswer) => string; expected: string }> = [
  { name: "the brief's name", answer: good({ name: LONG_NAME }), nameOf: (a) => a.name, expected: CUT_NAME },
  {
    name: "a criterion's name",
    answer: good({ criteria: [{ name: LONG_NAME, statement: "a second request reads no file within 5 ms", proof: "the reproduction turns green", severity: "blocking" }] }),
    nameOf: (a) => a.criteria[0].name, expected: CUT_NAME,
  },
];
