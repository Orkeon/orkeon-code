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
  { name: "all the independent briefs go in one call", marker: /Put all the independent briefs in one call, never two/ },
  { name: "each brief counts toward the turn's spawns", marker: /Each brief counts toward the turn's spawns/ },
  { name: "the briefs past the spawns are not run", marker: /those past them come back not run/ },
  { name: "a lone or dependent question goes to spawn_agent", marker: /For one question, or one that depends on a report, use spawn_agent/ },
  { name: "a report with no citation comes back unsourced", marker: /A report that cites no path:line comes back marked unsourced: a lead to check/ },
];

/** The rules the descriptions of a brief's fields state, one marker each. */
export const EXPLORE_FIELD_RULES: readonly DescriptionRule[] = [
  { name: "the question is what the explorer answers", marker: /^The one question the explorer answers; with the fields below, all it sees\.$/ },
  { name: "the paths are where it starts", marker: /^The paths the explorer starts from\.$/ },
  { name: "the exclusions are not established again", marker: /already know or ruled out, so the explorer does not establish it again/ },
  { name: "the expected shape is the report's", marker: /^The shape of the report you want back/ },
  { name: "the label names the header", marker: /naming the brief in the result's header/ },
];
