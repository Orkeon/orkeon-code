// The rules the explore_parallel tool description states (docs/turn.md, The explorer, Several at once), one marker
// each.

export interface DescriptionRule {
  readonly name: string;
  readonly marker: RegExp;
}

export const EXPLORE_PARALLEL_RULES: readonly DescriptionRule[] = [
  { name: "the briefs run at once", marker: /Run several independent briefs at once/ },
  { name: "one read-only explorer per brief", marker: /one read-only explorer each/ },
  { name: "every report comes back in one result", marker: /return every report in one result, one header per brief/ },
  { name: "one call per message holds all the independent briefs", marker: /One call per message holding all the independent briefs/ },
  { name: "two calls in one message run one after the other", marker: /two calls in one message run one after the other/ },
  { name: "independent follow-ups go in a new call after the reports", marker: /Independent follow-ups the reports raise go in a new call once you have read them/ },
  { name: "each brief counts toward the turn's spawns", marker: /Each brief counts toward the turn's spawns/ },
  { name: "the briefs past the spawns are not run", marker: /those past them come back not run/ },
  { name: "a lone or dependent question goes to spawn_agent", marker: /For one question, or one that depends on a report, use spawn_agent/ },
  { name: "a report with no citation comes back unsourced", marker: /A report that cites no path:line comes back marked unsourced: a lead to check/ },
];

/** What the explore_parallel description no longer says: a second call, a later wave of independent follow-ups
 *  included, forbidden. */
export const RETIRED_EXPLORE_PARALLEL_RULES: readonly DescriptionRule[] = [
  { name: "never a second call", marker: /never two/ },
];

/** The rules the descriptions of a brief's fields state, one marker each. */
export const EXPLORE_FIELD_RULES: readonly DescriptionRule[] = [
  { name: "the question is what the explorer answers", marker: /^The one question the explorer answers; with the fields below, all it sees\.$/ },
  { name: "the paths are where it starts", marker: /^The paths the explorer starts from\.$/ },
  { name: "the exclusions are not established again", marker: /already know or ruled out, so the explorer does not establish it again/ },
  { name: "the expected shape is the report's", marker: /^The shape of the report you want back/ },
  { name: "the label names the header", marker: /naming the brief in the result's header/ },
];

/** The rules the verify_claims tool description states (docs/turn.md, The verifier), one marker each. */
export const VERIFY_CLAIMS_RULES: readonly DescriptionRule[] = [
  { name: "the claims an answer rests on are checked before it is given", marker: /^Check the claims your answer rests on before you give it/ },
  { name: "only the claims the header's search rules send, in every variant", marker: /the ones your search rules send here/ },
  { name: "the turn then reads one confirmed line itself, a spot-check", marker: /then read one confirmed path:line yourself, not all of them/ },
  { name: "read-only verifiers read the cited lines", marker: /read-only verifiers read the lines each claim cites/ },
  { name: "one verdict line per claim with its path:line", marker: /one line per claim, confirmed, refuted or unverifiable, with the path:line that decides it/ },
  { name: "a refuted or unverifiable claim is not stated as fact", marker: /A refuted or unverifiable claim is not stated as fact/ },
  { name: "each verifier counts toward the turn's spawns", marker: /counts toward the turn's spawns/ },
];

/** What the verify_claims description no longer says: the condition of one header variant, false in the other. */
export const RETIRED_VERIFY_CLAIMS_RULES: readonly DescriptionRule[] = [
  { name: "the claims of agents' reports or past a handful of the turn's reads", marker: /agents' reports or past a handful/ },
];

/** The rules the descriptions of a claim's fields state, one marker each. */
export const VERIFY_FIELD_RULES: readonly DescriptionRule[] = [
  { name: "only the claims the answer rests on", marker: /the ones the answer or the change rests on, not every line of the reports/ },
  { name: "the id starts the verdict line", marker: /A short name the verdict line starts with/ },
  { name: "one statement as the answer would write it", marker: /^One statement to check/ },
  { name: "the refs are the path:line it rests on", marker: /The path:line it rests on \(src\/a\.ts:40-52\), one to four/ },
];
