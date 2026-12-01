// The language of the free text a dev crew asks the model for (/dev-spec, /dev-change, /dev-learn, /dev-plan,
// /dev-implement, /dev-verify, /dev-batches and the shared reviewer): one line every prompt of theirs that asks for
// text a person reads carries, in every mode, so that a person reads the questions, the files and the findings in the
// session's language. `language` is the session's `answer.language`, "" when unset; the scope of each crew says what
// its free text is, what it keeps beyond the shared fixed values, and where the language comes from when unset.

/** What a crew writes in the language, what it keeps as given beyond the shared fixed values ("" when nothing), and
 *  the language it falls back on when the session sets none. */
export interface FreeTextScope {
  free: string;
  kept: string;
  fallback: string;
}

const FIXED_VALUES =
  "JSON keys, every fixed value this prompt lists (severities, sources, importance, statuses, filters, axes, " +
  "verdicts, ids such as UC-01, words such as cross-cutting, TBD, Blocking or Major), the markers code parses (the " +
  "labels of a line, a heading, a mark it gives), paths, code names and text copied from the material stay exactly " +
  "as given.";

const FROM_THE_REQUEST = "the language of the request (of the material when there is no request)";
const FROM_THE_SHEET =
  "the language of the batch sheet's free text (its intent and its descriptions; its headings are always English)";

/** /dev-spec and /dev-change: a person wrote the request, the file and its questions are read by one. */
export const SPEC_LANGUAGE: FreeTextScope = {
  free: "names, statements, scenarios, questions, topics, options and their descriptions, impacts, reasons, notes",
  kept: "",
  fallback: FROM_THE_REQUEST,
};

/** /dev-plan: the plan is written from a spec or a brief; the names of its tests follow the repository. */
export const PLAN_LANGUAGE: FreeTextScope = {
  free: "titles, descriptions, risks, notes, assumptions, reasons",
  kept: "",
  fallback: "the language the source (the spec or the change brief) is written in",
};

/** /dev-implement: the roles' briefs are written by code; the lines code reads back keep their words. */
export const IMPLEMENT_LANGUAGE: FreeTextScope = {
  free: "reasons, notes, assumptions",
  kept:
    "The labels `Cost:` and `Assumption:` stay as given. The whole Cost line, its counts and where a port call sits " +
    "included, is written in English: code reads it in English only. An Assumption line that assumes nothing says " +
    "none, in English.",
  fallback: FROM_THE_SHEET,
};

/** /dev-verify: the auditor's findings on a batch, its brief written by code. */
export const AUDIT_LANGUAGE: FreeTextScope = {
  free: "findings, fixes, reasons, notes",
  kept: "",
  fallback: FROM_THE_SHEET,
};

/** The reviewer of a spec, a brief, a plan or the next batch (/dev-spec, /dev-change, /dev-plan, /dev-batches). */
export const REVIEW_LANGUAGE: FreeTextScope = {
  free: "questions, their evidence, reasons",
  kept: "",
  fallback: "the language the files under review are written in",
};

/** /dev-learn: the lines of a motif go into an owner file, so they follow that file, not the session. */
export const LEARN_LANGUAGE: FreeTextScope = {
  free: "titles, novelty, reasons",
  kept:
    "lines_added and preventive_line follow the language and the conventions of the owner file they go into; " +
    "key_term is written as the owner file words it; topic is an ASCII kebab-case slug, in English (lowercase a-z, " +
    "digits and dashes), a refused motif's slug reused as it is.",
  fallback: "the language the rows of the table are written in",
};

/** The language line of a dev prompt: the session's language when set, else the scope's fallback. */
export const freeTextLanguageLine = (language: string, scope: FreeTextScope): string =>
  `Language: write every free text of the answer (${scope.free}) in ${language !== "" ? language : scope.fallback}. ` +
  `${FIXED_VALUES}${scope.kept !== "" ? ` ${scope.kept}` : ""}`;

/** The line of a prompt that asks for code: the code stays in the repository's conventions, whatever the language. */
export const CODE_KEEPS_REPOSITORY_CONVENTIONS =
  "Code, its comments and the names of tests follow the repository's conventions, whatever the language of the free text.";
