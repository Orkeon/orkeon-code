// HumanInput adapter: human_input (RT-08) as the dev steps ask it. No answer is ever made on the person's behalf:
// every `choice` and `text` carries a default value no option holds, so whichever unattended provider answers (the
// auto-approver returns the default, the observed runner returns it when nobody replies) is read as "nobody
// answered", `was_default` or not; a `multi` gets no recommended option and a first option meaning "decide later",
// which the auto-approver picks and nobody else needs to. A host without the tool, or a call that throws, is
// nobody answering too; a form says why (the error's message, or that the host has no tool), but not when the call
// threw the run's cancellation (a crew stopped withdraws its form): that is a quiet stop. The REPL marks the
// recommended option even with a default value set (Orkeon #517), without preselecting it; an empty `text` is no
// answer. A `form` carries the same default: the auto-approver answers it with nothing and `was_default`, a form left
// (`cancelled`) or a reply without answers is nobody answering; a question its tab left unanswered comes back null,
// a free answer equal to the default is none, and only labels of its options count. A reply in which no tab carries
// an answer is nobody answering too, without a reason: the observed runner, nobody replying, asks the tabs one by one
// and returns each unanswered, with no `was_default`, which would otherwise read as a person leaving every tab open.
import type { FormAnswer, FormQuestion, HumanInput } from "../../application/ports.ts";
import { pick } from "./tool-results.ts";
import { DECIDE_LATER, NO_ANSWER } from "./markers.ts";
import { NO_HUMAN_INPUT_TOOL } from "./messages.ts";
import { errorText } from "../../domain/error-text.ts";
import { isCancellation } from "../../domain/cancellation.ts";

type HumanInputTools = Partial<Pick<OrkeonTools, "humanInput">>;
const NOBODY = { answered: false } as const;

function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function valuesOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

type FormInput = NonNullable<Parameters<OrkeonTools["humanInput"]>[0]["questions"]>[number];

function formQuestion(q: FormQuestion): FormInput {
  return {
    id: q.id, header: q.header, prompt: q.prompt, allow_other: true,
    options: q.options.map((o) => (o.description === undefined ? { label: o.label } : { label: o.label, description: o.description })),
    ...(q.detail === undefined ? {} : { detail: q.detail }),
    ...(q.multi === undefined ? {} : { multi: q.multi }),
    ...(q.recommended === undefined ? {} : { recommended: q.recommended }),
  };
}

/** The answer of one question from its entry of the reply: null when its tab was left unanswered. */
function formAnswer(entry: unknown, q: FormQuestion): FormAnswer | null {
  if (entry === undefined || pick(entry, "answered", "Answered") !== true) return null;
  const other = textOf(pick(entry, "other", "Other")).trim();
  if (other !== "") return other === NO_ANSWER ? null : { text: other };
  const picked = valuesOf(pick(entry, "values", "Values"));
  const values = q.options.map((o) => o.label).filter((label) => picked.includes(label));
  return values.length === 0 ? null : { values };
}

export function createHumanInput(tools: HumanInputTools): HumanInput {
  /** The reply, or why there is none: the host has no tool, or the call threw; a cancellation is no reply, without a
   *  reason. */
  const call = async (input: Parameters<OrkeonTools["humanInput"]>[0]): Promise<{ reply: unknown } | { failed: string }> => {
    if (typeof tools.humanInput !== "function") return { failed: NO_HUMAN_INPUT_TOOL };
    try {
      return { reply: await tools.humanInput(input) };
    } catch (e) {
      return isCancellation(e) ? { reply: null } : { failed: errorText(e) };
    }
  };
  const ask = async (input: Parameters<OrkeonTools["humanInput"]>[0]): Promise<unknown> => {
    const r = await call(input);
    return "failed" in r ? null : r.reply;
  };
  return {
    async choice(prompt, options) {
      const r = await ask({ prompt, input_type: "choice", choices: [...options], recommended: 0, default_value: NO_ANSWER });
      if (r === null) return NOBODY;
      const value = textOf(pick(r, "response", "Response"));
      if (pick(r, "was_default", "WasDefault") === true || value === NO_ANSWER || !options.includes(value)) return NOBODY;
      return { answered: true, value };
    },
    async text(prompt) {
      const r = await ask({ prompt, input_type: "text", default_value: NO_ANSWER });
      if (r === null) return NOBODY;
      const value = textOf(pick(r, "response", "Response")).trim();
      if (pick(r, "was_default", "WasDefault") === true || value === NO_ANSWER || value === "") return NOBODY;
      return { answered: true, value };
    },
    async multi(prompt, options) {
      const r = await ask({ prompt, input_type: "multi", choices: [DECIDE_LATER, ...options] });
      if (r === null) return NOBODY;
      const picked = valuesOf(pick(r, "values", "Values"));
      if (picked.length === 0 || picked.includes(DECIDE_LATER)) return NOBODY;
      return { answered: true, values: options.filter((o) => picked.includes(o)) };
    },
    async form(title, questions) {
      const called = await call({ prompt: title, input_type: "form", questions: questions.map(formQuestion), default_value: NO_ANSWER });
      if ("failed" in called) return { answered: false, reason: called.failed };
      const r = called.reply;
      if (r === null || r === undefined) return NOBODY;
      if (pick(r, "cancelled", "Cancelled") === true || pick(r, "was_default", "WasDefault") === true) return NOBODY;
      const entries = pick(r, "answers", "Answers");
      if (!Array.isArray(entries)) return NOBODY;
      const byId = new Map<string, unknown>();
      for (const e of entries) byId.set(textOf(pick(e, "id", "Id")), e);
      const answers = questions.map((q) => formAnswer(byId.get(q.id), q));
      return answers.every((a) => a === null) ? NOBODY : { answered: true, answers };
    },
  };
}
