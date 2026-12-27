// The route of the main turn's own act, by what `route.turn` holds.
/** A value of `route.turn` that is not `on`, and its name in a test. */
export const TURN_OFF_SETTINGS: readonly { name: string; value: string | null }[] = [
  { name: "off", value: "off" },
  { name: "unset", value: null },
  { name: "no known word", value: "yes" },
];

/** The task a turn asks its route about. */
export const TURN_TASK = { crew: "main-loop", brief: "fix the parser" };

/** The level the pick answers beside `route.turn.minEffort`, and the level the turn's route answers. */
export const MIN_EFFORT_CASES: readonly { name: string; floor: string | null; picked: "low" | "high" | null; effort: string | null }[] = [
  { name: "raises a level picked under route.turn.minEffort to it", floor: "medium", picked: "low", effort: "medium" },
  { name: "keeps a level picked above route.turn.minEffort", floor: "medium", picked: "high", effort: "high" },
  { name: "keeps the level picked when route.turn.minEffort is unset", floor: null, picked: "low", effort: "low" },
  { name: "keeps the level picked when route.turn.minEffort names no level", floor: "least", picked: "low", effort: "low" },
  { name: "answers no level when the pick answered none, whatever route.turn.minEffort", floor: "medium", picked: null, effort: null },
];

/** What `route.turn.unsure` does with a pick that was not sure: the settings beside `route.turn`, what the route
 *  answered, and what the turn's route answers. */
export const UNSURE_CASES: readonly {
  name: string; settings: Record<string, string>; answer: { profile: string | null; effort: "low" | "high" | null; unsure?: true };
  routed: { profile: string | null; effort: string | null; unsure?: true };
}[] = [
  {
    name: "sends an unsure pick to the rung route.turn.unsure names, at route.turn.minEffort when no level was picked",
    settings: { "route.ladder": "small,middle,large", "route.turn.unsure": "middle", "route.turn.minEffort": "medium" },
    answer: { profile: null, effort: null, unsure: true },
    routed: { profile: "middle", effort: "medium" },
  },
  {
    name: "keeps the level a sure level pick gave an unsure profile pick",
    settings: { "route.ladder": "small,middle,large", "route.turn.unsure": "Middle", "route.turn.minEffort": "medium" },
    answer: { profile: null, effort: "high", unsure: true },
    routed: { profile: "middle", effort: "high" },
  },
  {
    name: "answers no level for an unsure pick when route.turn.minEffort is unset",
    settings: { "route.ladder": "small,middle,large", "route.turn.unsure": "middle" },
    answer: { profile: null, effort: null, unsure: true },
    routed: { profile: "middle", effort: null },
  },
  {
    name: "leaves an unsure pick on the turn's profile when route.turn.unsure is unset",
    settings: { "route.ladder": "small,middle,large" },
    answer: { profile: null, effort: null, unsure: true },
    routed: { profile: null, effort: null, unsure: true },
  },
  {
    name: "leaves an unsure pick on the turn's profile when route.turn.unsure names no rung of the ladder",
    settings: { "route.ladder": "small,middle,large", "route.turn.unsure": "huge" },
    answer: { profile: null, effort: null, unsure: true },
    routed: { profile: null, effort: null, unsure: true },
  },
  {
    name: "leaves a sure pick of the turn's own profile where it is, whatever route.turn.unsure",
    settings: { "route.ladder": "small,middle,large", "route.turn.unsure": "middle" },
    answer: { profile: null, effort: "high" },
    routed: { profile: null, effort: "high" },
  },
];
