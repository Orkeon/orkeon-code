// The cases of the dev prompts' language line: every crew's scope, the language it names set and unset, the markers
// of what stays as given in all of them, and the rules a scope adds of its own.
import {
  AUDIT_LANGUAGE, IMPLEMENT_LANGUAGE, LEARN_LANGUAGE, PLAN_LANGUAGE, REVIEW_LANGUAGE, SPEC_LANGUAGE,
} from "../../../../../src/shared/domain/dev/prompts/answer-language.ts";
import type { FreeTextScope } from "../../../../../src/shared/domain/dev/prompts/answer-language.ts";

/** Every scope, under the crews it serves, with the words of its fallback when answer.language is unset. */
export const SCOPES: ReadonlyArray<{ crew: string; scope: FreeTextScope; fallback: string }> = [
  { crew: "/dev-spec and /dev-change", scope: SPEC_LANGUAGE, fallback: "in the language of the request" },
  { crew: "/dev-plan", scope: PLAN_LANGUAGE, fallback: "in the language the source (the spec or the change brief) is written in" },
  { crew: "/dev-implement", scope: IMPLEMENT_LANGUAGE, fallback: "in the language of the batch sheet's free text (its intent and its descriptions" },
  { crew: "/dev-verify", scope: AUDIT_LANGUAGE, fallback: "in the language of the batch sheet's free text (its intent and its descriptions" },
  { crew: "the reviewer", scope: REVIEW_LANGUAGE, fallback: "in the language the files under review are written in" },
  { crew: "/dev-learn", scope: LEARN_LANGUAGE, fallback: "in the language the rows of the table are written in" },
];

/** The marker of the session's language when it is set. */
export const SET_MARKER = "in French.";

/** One marker per rule every scope's line states whatever the language. */
export const KEPT_MARKERS: ReadonlyArray<[rule: string, marker: string]> = [
  ["every free text of the answer", "write every free text of the answer ("],
  ["the JSON keys kept", "JSON keys"],
  ["the fixed values kept", "every fixed value this prompt lists"],
  ["the ids and words kept, TBD among them", "ids such as UC-01, words such as cross-cutting, TBD, Blocking or Major"],
  ["the copied text kept", "text copied from the material stay exactly as given"],
  ["the verdicts and axes kept", "axes, verdicts"],
  ["the paths and code names kept", "paths, code names"],
  ["the markers code parses kept", "the markers code parses (the labels of a line, a heading, a mark it gives)"],
];

/** The rules a scope states of its own, one marker each. */
export const OWN_RULES: ReadonlyArray<{ name: string; scope: FreeTextScope; marker: string }> = [
  { name: "keeps the Cost: and Assumption: labels of the implement roles", scope: IMPLEMENT_LANGUAGE, marker: "The labels `Cost:` and `Assumption:`" },
  { name: "writes the whole Cost line in English, its where part included", scope: IMPLEMENT_LANGUAGE, marker: "The whole Cost line, its counts and where a port call sits included, is written in English" },
  { name: "writes the none of an empty Assumption line in English", scope: IMPLEMENT_LANGUAGE, marker: "An Assumption line that assumes nothing says none, in English" },
  { name: "writes a learn motif's lines in its owner file's language", scope: LEARN_LANGUAGE, marker: "lines_added and preventive_line follow the language and the conventions of the owner file" },
  { name: "writes a learn key_term as its owner file words it", scope: LEARN_LANGUAGE, marker: "key_term is written as the owner file words it" },
  { name: "keeps a learn topic an ASCII kebab-case slug in English", scope: LEARN_LANGUAGE, marker: "topic is an ASCII kebab-case slug, in English" },
];

/** What a scope leaves out of its free text, because code or the repository fixes it. */
export const NOT_FREE: ReadonlyArray<{ name: string; scope: FreeTextScope; word: string }> = [
  { name: "leaves the names out of the plan's free text (its tests are named after the repository)", scope: PLAN_LANGUAGE, word: "names" },
  { name: "leaves the topics out of learn's free text (a topic is a slug)", scope: LEARN_LANGUAGE, word: "topics" },
  { name: "leaves the lines out of learn's free text (they follow the owner file)", scope: LEARN_LANGUAGE, word: "lines" },
];

/** The rule of the code line: the repository's conventions whatever the language. */
export const CODE_MARKER = "follow the repository's conventions";
