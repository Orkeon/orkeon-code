// The ports and the entries the decision model's judging of the fan-out runs over: a FakeConfigStore with the
// settings each case turns on, a FakeDecisionModel, the reports of two briefs, the claims and their verdicts.
import type { FanOutJudge, ReportEntry } from "../../../../src/crews/main-loop/application/fan-out-judge.ts";
import type { Claim } from "../../../../src/crews/main-loop/domain/verify-claims.ts";
import type { Verdict } from "../../../../src/crews/main-loop/domain/verdict.ts";
import { FakeConfigStore } from "../../../support/doubles/fake-config-store.ts";
import { FakeDecisionModel } from "../../../support/doubles/fake-decision-model.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";

/** The judging with `settings` set (`compaction.prune`, `verify.rank`), a decision model and a log. */
export function judgeSetup(settings: Record<string, string> = {}) {
  const config = new FakeConfigStore();
  config.values = { ...settings };
  const decision = new FakeDecisionModel();
  const log = new FakeLogger();
  const judge: FanOutJudge = { config, decision, request: "where is the gate?" };
  return { config, decision, log, judge };
}

/** One section of 6 000 characters of `letter`, citing `src/<letter>.ts:1`. */
const section = (letter: string): string => `${letter.repeat(6_000)} at src/${letter}.ts:1`;

/** The sections of the two reports: a, b, c and d, e, f. */
export const FIRST_SECTIONS = ["a", "b", "c"].map(section);
export const SECOND_SECTIONS = ["d", "e", "f"].map(section);

/** Two ok reports of three sections each, past the limit once joined. */
export const LONG_ENTRIES: readonly ReportEntry[] = [
  { brief: { question: "where is the gate?" }, settled: { status: "ok", reply: FIRST_SECTIONS.join("\n\n") } },
  { brief: { question: "who calls it?" }, settled: { status: "ok", reply: SECOND_SECTIONS.join("\n\n") } },
];

/** Two short reports, under the limit. */
export const SHORT_ENTRIES: readonly ReportEntry[] = [
  { brief: { question: "where?" }, settled: { status: "ok", reply: "one at src/a.ts:1\n\ntwo" } },
  { brief: { question: "who?" }, settled: { status: "ok", reply: "three at src/b.ts:2" } },
];

/** The decision model's answer for every report: the middle section helps least. */
export const MIDDLE_LEAST = {
  s1: { type: "noul" as const, probability: 0.9 },
  s2: { type: "noul" as const, probability: 0.1 },
  s3: { type: "noul" as const, probability: 0.5 },
};

/** The second report once its middle section is cut, the later of the two that tie, which frees enough. */
export const SECOND_PRUNED =
  `${SECOND_SECTIONS[0]}\n\n${SECOND_SECTIONS[2]}\n\n[1 section of this report cut as the least relevant to its question; it cited src/e.ts:1]`;

/** The line the log shows for that cut. */
export const PRUNED_LINE = "info: explore_parallel: 1 section(s) of 1 report(s) cut as the least relevant, about 5925 characters freed";

/** Three claims, and verdicts that confirm c1 and c3. */
export const CLAIMS: readonly Claim[] = [1, 2, 3].map((n) => ({ id: `c${n}`, claim: `claim ${n}`, refs: [`src/${n}.ts:${n}`] }));
export const TWO_CONFIRMED: readonly Verdict[] = [
  { id: "c1", verdict: "confirmed", evidence: "src/1.ts:1 holds" },
  { id: "c2", verdict: "refuted", evidence: "src/2.ts:2 says no" },
  { id: "c3", verdict: "confirmed", evidence: "src/3.ts:3 holds" },
];
export const ONE_CONFIRMED: readonly Verdict[] = [TWO_CONFIRMED[0], TWO_CONFIRMED[1], { id: "c3", verdict: "unverifiable", evidence: "" }];

/** The decision model choosing c3 as the claim the answer rests on most. */
export const CHOSE_C3 = { carries: { type: "choice" as const, choice: "c3", confidence: 0.8, probabilities: { c3: 0.8, c1: 0.2 } } };
