// The stand-in of tools.humanInput the createHumanInput tests drive, and the replies read as nobody answering.
import { createHumanInput } from "../../../../src/shared/infrastructure/orkeon/human-input.ts";
import { DECIDE_LATER, NO_ANSWER } from "../../../../src/shared/infrastructure/orkeon/markers.ts";
import { NO_HUMAN_INPUT_TOOL } from "../../../../src/shared/infrastructure/orkeon/messages.ts";

type HumanInput = ReturnType<typeof createHumanInput>;

/** A humanInput tool answering `reply` (or throwing it) and recording each input, and the adapter built over it. */
export function stub(reply: unknown | Error) {
  const calls: any[] = [];
  const tools = {
    humanInput: async (input: any) => {
      calls.push(input);
      if (reply instanceof Error) throw reply;
      return reply as any;
    },
  };
  return { human: createHumanInput(tools as any), calls };
}

export interface NobodyCase {
  name: string;
  /** The adapter, built over what the runtime provider returns. */
  human: () => HumanInput;
}

/** A choice between "A" and "B" that nobody answered. */
export const CHOICE_NOBODY: readonly NobodyCase[] = [
  { name: "reads the auto-approver's default as nobody", human: () => stub({ response: NO_ANSWER, was_default: true }).human },
  { name: "reads the observed runner's default as nobody", human: () => stub({ response: NO_ANSWER }).human },
  { name: "reads a value outside the options as nobody", human: () => stub({ response: "C" }).human },
  { name: "reads a throw as nobody", human: () => stub(new Error("no tty")).human },
  { name: "reads a host without the tool as nobody", human: () => createHumanInput({}) },
];

/** A text question that nobody answered. */
export const TEXT_NOBODY: readonly NobodyCase[] = [
  { name: "reads an empty text as nobody", human: () => stub({ response: "" }).human },
  { name: "reads the default text as nobody", human: () => stub({ response: NO_ANSWER, was_default: true }).human },
];

/** A multi selection over ["m1"] that decides nothing. */
export const MULTI_NOBODY: readonly NobodyCase[] = [
  { name: "reads 'Decide later' as deciding nothing", human: () => stub({ values: [DECIDE_LATER] }).human },
  { name: "reads an empty selection as deciding nothing", human: () => stub({ values: [] }).human },
];

/** Two tabs: Q1 a choice between a described "A" and "B", Q2 free text. */
export const FORM_QUESTIONS = [
  { id: "Q1", header: "Scope", prompt: "Q1 (Major): A or B?", detail: "the command", options: [{ label: "A", description: "the first" }, { label: "B" }], recommended: 0 },
  { id: "Q2", header: "Q2", prompt: "Q2 (Blocking): Why?", options: [] },
];

/** What the runtime is sent for FORM_QUESTIONS under the title "dev-spec x". */
export const FORM_INPUT = {
  prompt: "dev-spec x", input_type: "form", default_value: NO_ANSWER,
  questions: [
    { id: "Q1", header: "Scope", prompt: "Q1 (Major): A or B?", allow_other: true, options: [{ label: "A", description: "the first" }, { label: "B" }], detail: "the command", recommended: 0 },
    { id: "Q2", header: "Q2", prompt: "Q2 (Blocking): Why?", allow_other: true, options: [] },
  ],
};

/** A form reply whose answers come in another order than the questions. */
export const FORM_REPLY = {
  cancelled: false, was_default: false,
  answers: [{ id: "Q2", answered: true, values: [], other: " because " }, { id: "Q1", answered: true, values: ["B"] }],
};

/** Form replies and the answers read from them, for FORM_QUESTIONS. */
export const FORM_ANSWERS: ReadonlyArray<{ name: string; reply: unknown; expected: unknown }> = [
  {
    name: "reads a tab left unanswered as null",
    reply: { answers: [{ id: "Q1", answered: false, values: [] }, { id: "Q2", answered: true, values: [], other: "x" }] },
    expected: [null, { text: "x" }],
  },
  {
    name: "reads a form submitted with every tab unanswered as each tab left open",
    reply: { cancelled: false, was_default: false, answers: [{ id: "Q1", answered: false, values: [] }, { id: "Q2", answered: false, values: [] }] },
    expected: [null, null],
  },
  {
    name: "reads a reply whose every answer is the default or no option as each tab left open",
    reply: { answers: [{ id: "Q1", answered: true, values: ["C"] }, { id: "Q2", answered: true, values: [], other: NO_ANSWER }] },
    expected: [null, null],
  },
  {
    name: "reads a question the reply leaves out as null",
    reply: { answers: [{ id: "Q2", answered: true, values: [], other: "x" }] },
    expected: [null, { text: "x" }],
  },
  {
    name: "reads a free answer equal to the default as null",
    reply: { answers: [{ id: "Q1", answered: true, values: [], other: NO_ANSWER }, { id: "Q2", answered: true, values: [], other: "x" }] },
    expected: [null, { text: "x" }],
  },
  {
    name: "keeps only the labels that are options",
    reply: { answers: [{ id: "Q1", answered: true, values: ["C", "A"] }, { id: "Q2", answered: true, values: ["Z"] }] },
    expected: [{ values: ["A"] }, null],
  },
  {
    name: "reads a reply in PascalCase",
    reply: { Cancelled: false, WasDefault: false, Answers: [{ Id: "Q1", Answered: true, Values: ["A"] }, { Id: "Q2", Answered: true, Values: [], Other: "x" }] },
    expected: [{ values: ["A"] }, { text: "x" }],
  },
];

/** A form that nobody answered. */
export const FORM_NOBODY: readonly NobodyCase[] = [
  {
    name: "reads the auto-approver's form, one unanswered entry per question, as nobody",
    human: () => stub({
      response: "", input_type: "form", is_approved: false, was_default: true, cancelled: false, values: [],
      answers: [{ id: "Q1", values: [], other: null, answered: false }, { id: "Q2", values: [], other: null, answered: false }],
    }).human,
  },
  { name: "reads a form left as nobody", human: () => stub({ answers: [{ id: "Q1", answered: true, values: ["A"] }], cancelled: true }).human },
  { name: "reads a reply without answers as nobody", human: () => stub({ response: "" }).human },
  {
    name: "reads the observed runner's form nobody replied to as nobody",
    human: () => stub({ cancelled: false, was_default: true, answers: [{ id: "Q1", answered: false, values: [] }, { id: "Q2", answered: false, values: [] }] }).human,
  },
  { name: "reads a form withdrawn by the run's cancellation as nobody, without a reason", human: () => stub(cancellation()).human },
];

/** What the runtime throws when the crew stops while its form is shown. */
function cancellation(): Error {
  const e = new Error("The operation was canceled.");
  e.name = "OperationCanceledException";
  return e;
}

/** A form that could not be shown, and the reason the adapter gives. */
export const FORM_FAILED: ReadonlyArray<NobodyCase & { reason: string }> = [
  { name: "reads a throw on a form as nobody, with its message", human: () => stub(new Error("no\ntty")).human, reason: "no tty" },
  { name: "reads a host without the tool, asked a form, as nobody, and says so", human: () => createHumanInput({}), reason: NO_HUMAN_INPUT_TOOL },
];
