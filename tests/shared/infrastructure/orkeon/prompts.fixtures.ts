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
];
