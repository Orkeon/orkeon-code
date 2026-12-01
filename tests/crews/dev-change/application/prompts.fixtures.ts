// The markers of the change brief writer's prompt: one per rule of a question's form it states.
export const QUESTION_MARKERS: ReadonlyArray<[rule: string, marker: string]> = [
  ["a question's closing mark, whatever the script", "Each question is one line ending with a question mark"],
  ["a question's topic", "topic: a word or two of at most 12 characters"],
  ["the recommended option first", "two to four with the one you recommend first"],
  ["an option's label", "a label of at most 60 characters"],
  ["an option's description", "a description of at most 120 characters saying what choosing it implies"],
  ["an option's form", "each on one line without ';' nor '|', and no long dash in a label"],
  ["no option to leave the question open", "Never list an option to leave the question open"],
];

