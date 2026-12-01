// The rules of a question's tab and options that the spec writer and the change writer both state: the limits code
// checks (src/shared/domain/dev/questions.ts), so that none is met first as a refusal.
import { MAX_DESCRIPTION_CHARS, MAX_LABEL_CHARS, MAX_TOPIC_CHARS } from "../questions.ts";

/** The lines of a prompt's Questions part on a question's topic and its options. */
export const QUESTION_OPTION_RULES: readonly string[] = [
  `- topic: a word or two of at most ${MAX_TOPIC_CHARS} characters that names the question on its tab.`,
  "- options are none, or two to four with the one you recommend first; each has a label of at most " +
    `${MAX_LABEL_CHARS} characters and a description of at most ${MAX_DESCRIPTION_CHARS} characters saying` +
    " what choosing it implies, each on one line without ';' nor " +
    "'|', and no long dash in a label.",
  "- Never list an option to leave the question open: a tab left unanswered keeps it open.",
];
