// The decision model in the fan-out (docs/turn.md, ADR 0052): where it judges what explore_parallel and verify_claims
// hand back, each use fail-open and off unless its setting says on. With `compaction.prune` on, joined reports past
// one file_read's cut lose their least relevant sections (domain/report-pruning.ts); with `verify.rank` on, the
// confirmed claim the answer rests on most is named first, as the one the turn reads itself (domain/verify-claims.ts).
// A setting that cannot be read, no decision model, a look at whether there is one or a call that throws, or an answer
// that does not read leave the result as it was; a run cancelled asks the decision model nothing. The wait on an answer
// is the host's to bound: its decision model gives up on an attempt past its TimeoutSeconds (30 s by default) and
// the call then reads as no answer. A race against a pause here would leave the turn's receive pending past the tool.

import type { DecisionAnswers, DecisionQuestions } from "../../../shared/domain/decision/questions.ts";
import type { DecisionModel, Logger } from "../../../shared/application/ports.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import type { ChildSettled } from "../../../shared/domain/agents/instances.ts";
import { PRUNE_CONFIG_KEY, pruneOn } from "../../../shared/domain/context-prune.ts";
import { VERIFY_RANK_CONFIG_KEY, verifyRankOn } from "../../../shared/domain/verify-rank.ts";
import type { Brief } from "../domain/explore-parallel.ts";
import { joinReports } from "../domain/explore-parallel.ts";
import {
  JOINED_REPORTS_PRUNE_CHARS, prunedReport, relevanceQuestions, relevanceScores, relevanceState, reportSections, sectionsToCut,
} from "../domain/report-pruning.ts";
import type { Claim, SpotCheck } from "../domain/verify-claims.ts";
import { confirmedClaims, spotCheckOf, weightQuestion, weightState } from "../domain/verify-claims.ts";
import type { Verdict } from "../domain/verdict.ts";
import { VERIFY_RANK_WITHOUT_DECISION_MODEL, reportsPrunedLine } from "./messages.ts";

/** What the fan-out's judging runs over: the session's settings, the host's decision model, the turn's request. */
export interface FanOutJudge {
  config: Pick<ConfigStore, "readValue">;
  decision: DecisionModel;
  /** The turn's request: what the weight of a confirmed claim is judged against. */
  request: string;
}

/** One brief of explore_parallel and how it ended. */
export interface ReportEntry {
  brief: Brief;
  settled: ChildSettled;
}

async function settingOn(config: FanOutJudge["config"], key: string, on: (value: string | null) => boolean): Promise<boolean> {
  try {
    const value = (await config.readValue(key)).value;
    return on(typeof value === "string" ? value : null);
  } catch {
    return false;
  }
}

/** Whether the host has a decision model; a host that throws on the question has none to ask. */
function decisionAvailable(decision: DecisionModel): boolean {
  try {
    return decision.available();
  } catch {
    return false;
  }
}

async function asked(decision: DecisionModel, state: string, questions: DecisionQuestions): Promise<DecisionAnswers | null> {
  try {
    return await decision.ask(state, questions);
  } catch {
    return null;
  }
}

/** The entries with the least relevant sections of their reports cut, when their joined reports pass
 *  JOINED_REPORTS_PRUNE_CHARS and `compaction.prune` is on; as they came otherwise. A report of one section is not
 *  asked about: it keeps it. A run cancelled leaves them as they came, and asks nothing. */
export async function prunedEntries(
  entries: readonly ReportEntry[], judge: FanOutJudge | undefined, log: Pick<Logger, "info">, cancelled: () => boolean = () => false,
): Promise<readonly ReportEntry[]> {
  if (judge === undefined || cancelled()) return entries;
  const excess = joinReports(entries).length - JOINED_REPORTS_PRUNE_CHARS;
  if (excess <= 0 || !decisionAvailable(judge.decision)) return entries;
  if (!await settingOn(judge.config, PRUNE_CONFIG_KEY, pruneOn)) return entries;
  const sections = entries.map((e) => e.settled.status === "ok" ? reportSections(e.settled.reply) : []);
  const scores = await Promise.all(entries.map(async (e, i) => {
    if (sections[i].length < 2) return sections[i].map(() => null);
    const answers = await asked(judge.decision, relevanceState(e.brief.question, sections[i]), relevanceQuestions(sections[i].length));
    return relevanceScores(answers, sections[i].length);
  }));
  const cuts = sectionsToCut(sections.map((s, i) => ({ sections: s, scores: scores[i] })), excess);
  const cutCount = cuts.reduce((n, c) => n + c.length, 0);
  if (cutCount === 0) return entries;
  const pruned = entries.map((e, i): ReportEntry => cuts[i].length === 0 || e.settled.status !== "ok"
    ? e
    : { brief: e.brief, settled: { ...e.settled, reply: prunedReport(sections[i], cuts[i]) } });
  const freed = joinReports(entries).length - joinReports(pruned).length;
  log.info(reportsPrunedLine(cutCount, cuts.filter((c) => c.length > 0).length, freed));
  return pruned;
}

/** The confirmed claim the turn reads itself first, when `verify.rank` is on and two claims or more are confirmed;
 *  none otherwise, and none when the run was cancelled, with nothing asked. */
export async function spotCheck(
  claims: readonly Claim[], verdicts: readonly Verdict[], judge: FanOutJudge | undefined, log: Pick<Logger, "warn">,
  cancelled: () => boolean = () => false,
): Promise<SpotCheck | undefined> {
  if (judge === undefined || cancelled()) return undefined;
  const confirmed = confirmedClaims(claims, verdicts);
  if (confirmed.length < 2) return undefined;
  if (!await settingOn(judge.config, VERIFY_RANK_CONFIG_KEY, verifyRankOn)) return undefined;
  if (!decisionAvailable(judge.decision)) {
    log.warn(VERIFY_RANK_WITHOUT_DECISION_MODEL);
    return undefined;
  }
  return spotCheckOf(await asked(judge.decision, weightState(judge.request), weightQuestion(confirmed)), confirmed, verdicts);
}
