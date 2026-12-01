// FakeHumanInput: the HumanInput port answering from a script. Every question lands in `asked` (its kind, prompt and
// options; a text has none) and is handed to `onAsk`, where a test takes its snapshot of the moment. `pick`, when
// set, answers each question; otherwise `answers` are taken in order. A string answers (a multi-select gets it as
// its one value), a string array answers a multi-select (a choice or a text gets its first value), null, an empty
// script or a missing first value is nobody answering. A `pick` that throws makes the question throw.
// A form lands in `forms` (its title and questions) and asks each of its questions in turn, as a question of kind
// "form" with its option labels and its tab's header, read as the HumanInput adapter reads the runtime's reply: a
// string is a free answer, trimmed, even when it equals a label (the panel returns typed text as such), a string
// array picks those of its values that are labels, in the options' order, LEFT_OPEN (or a blank string, or an array
// holding no label) leaves the tab unanswered (null), and nobody answering one question is nobody answering the whole
// form (`answered: false`, the questions after it not asked), as is a form whose every tab is left unanswered. A
// `formFailure` set is a form that could not be shown: none of its questions asked, `answered: false` with that reason.
import type { FormAnswer, FormQuestion, HumanInput } from "../../../src/shared/application/ports.ts";

export type HumanQuestion = { kind: "choice" | "text" | "multi" | "form"; prompt: string; options: readonly string[]; header?: string };
/** The scripted answer that leaves a tab of a form unanswered. */
export const LEFT_OPEN = "";
export type HumanAnswer = string | string[] | null;

export class FakeHumanInput implements HumanInput {
  answers: HumanAnswer[] = [];
  pick: ((question: HumanQuestion) => HumanAnswer) | null = null;
  onAsk: ((question: HumanQuestion) => void) | null = null;
  asked: HumanQuestion[] = [];
  forms: Array<{ title: string; questions: readonly FormQuestion[] }> = [];
  formFailure: string | null = null;

  answer(question: HumanQuestion): HumanAnswer {
    this.asked.push(question);
    this.onAsk?.(question);
    if (this.pick) return this.pick(question);
    return this.answers.length === 0 ? null : this.answers.shift() ?? null;
  }

  single(question: HumanQuestion): { answered: true; value: string } | { answered: false } {
    const a = this.answer(question);
    const value = Array.isArray(a) ? a[0] : a;
    return value === null || value === undefined ? { answered: false } : { answered: true, value };
  }

  async choice(prompt: string, options: readonly string[]): Promise<{ answered: true; value: string } | { answered: false }> {
    return this.single({ kind: "choice", prompt, options });
  }

  async text(prompt: string): Promise<{ answered: true; value: string } | { answered: false }> {
    return this.single({ kind: "text", prompt, options: [] });
  }

  async multi(prompt: string, options: readonly string[]): Promise<{ answered: true; values: string[] } | { answered: false }> {
    const a = this.answer({ kind: "multi", prompt, options });
    if (a === null) return { answered: false };
    return { answered: true, values: Array.isArray(a) ? a : [a] };
  }

  async form(title: string, questions: readonly FormQuestion[]): Promise<{ answered: true; answers: (FormAnswer | null)[] } | { answered: false; reason?: string }> {
    this.forms.push({ title, questions });
    if (this.formFailure !== null) return { answered: false, reason: this.formFailure };
    const answers: (FormAnswer | null)[] = [];
    for (const q of questions) {
      const labels = q.options.map((o) => o.label);
      const a = this.answer({ kind: "form", prompt: q.prompt, options: labels, header: q.header });
      if (a === null || a === undefined) return { answered: false };
      if (Array.isArray(a)) {
        const values = labels.filter((label) => a.includes(label));
        answers.push(values.length === 0 ? null : { values });
      } else {
        const text = a.trim();
        answers.push(text === LEFT_OPEN ? null : { text });
      }
    }
    return answers.every((x) => x === null) ? { answered: false } : { answered: true, answers };
  }
}
