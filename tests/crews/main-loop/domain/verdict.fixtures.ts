// The verifier replies parseVerdicts reads, the ids it was handed, and the verdicts it gives (docs/turn.md, "The
// verifier"): the shapes a model writes, the lines it leaves out, the ones it adds.
import type { Verdict } from "../../../../src/crews/main-loop/domain/verdict.ts";
import { VERDICT_MISSING, confirmedUncited } from "../../../../src/crews/main-loop/domain/prompts.ts";

export interface VerdictCase {
  name: string;
  reply: string;
  ids: readonly string[];
  verdicts: readonly Verdict[];
}

export const VERDICT_CASES: readonly VerdictCase[] = [
  {
    name: "reads a line in the prompt's shape",
    reply: "c1 confirmed — src/gate.ts:12 returns false on a deny",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/gate.ts:12 returns false on a deny" }],
  },
  {
    name: "reads a list marker, bold around the id, a colon and a plain dash",
    reply: "- **c2**: refuted - src/b.ts:4 reads `x`, not `y`",
    ids: ["c2"],
    verdicts: [{ id: "c2", verdict: "refuted", evidence: "src/b.ts:4 reads `x`, not `y`" }],
  },
  {
    name: "reads a numbered line, backticks around the id and the verdict in capitals",
    reply: "3. `c3` UNVERIFIABLE: the file the claim cites is gone",
    ids: ["c3"],
    verdicts: [{ id: "c3", verdict: "unverifiable", evidence: "the file the claim cites is gone" }],
  },
  {
    name: "gives the verdicts in the order of the ids, not of the reply",
    reply: "b refuted — src/b.ts:2 is a let\na confirmed — src/a.ts:1 holds it",
    ids: ["a", "b"],
    verdicts: [
      { id: "a", verdict: "confirmed", evidence: "src/a.ts:1 holds it" },
      { id: "b", verdict: "refuted", evidence: "src/b.ts:2 is a let" },
    ],
  },
  {
    name: "reports a claim with no line as unverifiable",
    reply: "c1 confirmed — src/a.ts:1 holds it",
    ids: ["c1", "c2"],
    verdicts: [
      { id: "c1", verdict: "confirmed", evidence: "src/a.ts:1 holds it" },
      { id: "c2", verdict: "unverifiable", evidence: VERDICT_MISSING },
    ],
  },
  {
    name: "drops a line for an id it was not handed",
    reply: "zz confirmed — src/z.ts:1 made up\nc1 refuted — src/a.ts:3 says otherwise",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "src/a.ts:3 says otherwise" }],
  },
  {
    name: "takes a confirmation that cites no path:line as unverifiable",
    reply: "c1 confirmed — looked right",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedUncited("looked right") }],
  },
  {
    name: "takes a confirmation that only echoes the prompt's example as unverifiable",
    reply: "c1 confirmed — src/app.ts:42",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedUncited("src/app.ts:42") }],
  },
  {
    name: "keeps a refutation that cites nothing, a missing file being one",
    reply: "c1 refuted — no such file",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "no such file" }],
  },
  {
    name: "keeps the first line of an id given twice",
    reply: "c1 refuted — src/a.ts:3 says otherwise\nc1 confirmed — src/a.ts:4 holds it",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "src/a.ts:3 says otherwise" }],
  },
  {
    name: "matches an id whatever its case, under the id it was handed",
    reply: "C1 confirmed — src/a.ts:1 holds it",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/a.ts:1 holds it" }],
  },
  {
    name: "reads no verdict out of prose that holds none",
    reply: "I checked the claims and they look plausible overall.",
    ids: ["c1"],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: VERDICT_MISSING }],
  },
];
