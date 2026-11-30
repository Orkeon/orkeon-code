// The form a person answers several questions in, one tab each: its questions and the answers read back. The
// HumanInput port asks it (ports/human.ts re-exports these types); the dev steps build its questions from their
// open questions (dev/questions.ts). Types only.

/** One option of a form question: its label, which an answer returns, and a line saying what it implies. */
export interface FormOption { label: string; description?: string }

/** One question of a form: `header` labels its tab, `detail` is shown under the prompt, `options` are picked by
 *  label (several when `multi`), `recommended` indexes the option put first. A free answer is always offered. */
export interface FormQuestion {
  id: string;
  header: string;
  prompt: string;
  detail?: string;
  options: readonly FormOption[];
  multi?: boolean;
  recommended?: number;
}

/** A question answered: the labels picked among its options, or the person's own text. */
export type FormAnswer = { values: string[] } | { text: string };
