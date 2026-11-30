// The rules of the carry-out request (docs/turn.md, "The main loop's context and request") and the marker each leaves in it.
export const CARRY_OUT_RULES: readonly { readonly name: string; readonly markers: readonly string[] }[] = [
  { name: "says the plan of the last answer is approved", markers: ["The user approved the plan of your last answer"] },
  { name: "asks for the whole plan, now", markers: ["Carry it out now, whole"] },
  { name: "says the session is no longer read-only", markers: ["no longer read-only"] },
  { name: "asks to write the files and run the commands the plan names", markers: ["write the files and run the commands"] },
  { name: "asks for a report of what was done and what was checked", markers: ["what was done and what was checked"] },
  { name: "says the plan's references were checked when it was made", markers: ["were checked when it was made: do not check them again"] },
  { name: "reads only the lines a change touches", markers: ["read only the lines a change touches"] },
  { name: "writes an outlined document from the plan's material, a long one by the writer", markers: ["written from its own material", "a long one by the writer"] },
  { name: "asks the report to name what was not checked again", markers: ["names what was not checked again"] },
  { name: "says the program wrote the request, not the user", markers: ["written by the program, not by the user"] },
  { name: "asks for the report in the language of the conversation", markers: ["write the report in the language of the conversation"] },
  { name: "leaves the files to the project's own writing", markers: ["the files as the project writes its own"] },
];
