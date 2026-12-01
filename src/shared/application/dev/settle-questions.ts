// The questions of a spec or a change brief asked to the person in forms of at most MAX_FORM_TABS tabs, Blocking
// first: a question with options offers them described, the recommended one first, and every tab takes a free
// answer. Each answered tab becomes a decision and its row leaves the open questions; a tab left unanswered keeps
// its question open, and so does a free answer that only says the person does not know (saysNotKnown). The file is written (`save`) after each form that decided something, before the next form.
// When nobody answers (an unattended run) the asking stops at once: nothing is decided on anyone's behalf, the
// questions stay in the file and the step reads BLOCKED; a form that could not be shown says why (`reason`).
// A decision records the option picked with its description (`label — description`), or the person's own text: a
// tab asks for one pick, so one option at most.
import type { FormAnswer, HumanInput } from "../ports.ts";
import { OPTION_SEPARATOR } from "../../domain/dev/markers.ts";
import { askingOrder, decide, formQuestions, saysNotKnown } from "../../domain/dev/questions.ts";
import type { Decision, Question } from "../../domain/dev/questions.ts";

/** The most tabs one form shows. */
export const MAX_FORM_TABS = 4;

export interface SettleDeps {
  human: HumanInput;
  /** The day a decision is recorded, yyyy-mm-dd. */
  today: string;
  /** Writes the file with these open questions and decisions; a throw stops the asking and is the caller's. */
  save: (open: Question[], decisions: Decision[]) => Promise<void>;
}

export interface Settled {
  open: Question[];
  decisions: Decision[];
  /** The decisions of this call, in the order they were made. */
  made: Decision[];
  /** True when nobody answered a form that was asked. */
  blocked: boolean;
  /** Why the form could not be shown, when the runtime said. */
  reason?: string;
}

/** The answer a decision records: each option picked with its description (`label — description`), joined by
 *  ", ", or the person's own text; null when there is none, or when the text only says the person does not know (a
 *  pick is never read so). A value that is no option is recorded as it is. */
export function answerText(q: Question, a: FormAnswer | null | undefined): string | null {
  if (a === null || a === undefined) return null;
  const described = (label: string): string => {
    const option = q.options.find((o) => o.label === label);
    return option === undefined || option.description === "" ? label : `${label}${OPTION_SEPARATOR}${option.description}`;
  };
  const text = ("values" in a ? a.values.map((v) => v.trim()).filter((v) => v !== "").map(described).join(", ") : a.text).trim();
  return text === "" || ("text" in a && saysNotKnown(text)) ? null : text;
}

/** Asks the open questions `which` selects (all by default), in asking order, titled by `label`. */
export async function settleQuestions(
  label: string, open: readonly Question[], decisions: readonly Decision[], deps: SettleDeps,
  which: (q: Question) => boolean = () => true,
): Promise<Settled> {
  let left = [...open];
  let all = [...decisions];
  const made: Decision[] = [];
  const asked = askingOrder(open).filter(which);
  for (let at = 0; at < asked.length; at += MAX_FORM_TABS) {
    const batch = asked.slice(at, at + MAX_FORM_TABS);
    const r = await deps.human.form(label, formQuestions(batch));
    if (!r.answered) {
      return { open: left, decisions: all, made, blocked: true, ...(r.reason === undefined ? {} : { reason: r.reason }) };
    }
    const fresh: Decision[] = [];
    for (const [k, q] of batch.entries()) {
      const answer = answerText(q, r.answers[k]);
      if (answer !== null) fresh.push(decide(q, answer, deps.today));
    }
    if (fresh.length === 0) continue;
    left = left.filter((o) => !fresh.some((d) => d.id === o.id));
    all = [...all, ...fresh];
    made.push(...fresh);
    await deps.save(left, all);
  }
  return { open: left, decisions: all, made, blocked: false };
}
