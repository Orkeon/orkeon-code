// The verifier replies parseVerdicts reads, the claims it was handed, and the verdicts it gives (docs/turn.md, "The
// verifier"): the shapes a model writes, the lines it leaves out, the ones it adds, the files a confirmation cites.
import type { Verdict, VerdictClaim } from "../../../../src/crews/main-loop/domain/verdict.ts";
import { VERDICT_MISSING, confirmedOffRefs, confirmedUncited } from "../../../../src/crews/main-loop/domain/prompts.ts";

export interface VerdictCase {
  name: string;
  reply: string;
  claims: readonly VerdictClaim[];
  verdicts: readonly Verdict[];
}

/** A claim handed to the verifier: its id and the `path:line` it cites. */
const claim = (id: string, ...refs: string[]): VerdictClaim => ({ id, refs });

export const VERDICT_CASES: readonly VerdictCase[] = [
  {
    name: "reads a line in the prompt's shape",
    reply: "c1 confirmed — src/gate.ts:12 returns false on a deny",
    claims: [claim("c1", "src/gate.ts:10")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/gate.ts:12 returns false on a deny" }],
  },
  {
    name: "reads a list marker, bold around the id, a colon and a plain dash",
    reply: "- **c2**: refuted - src/b.ts:4 reads `x`, not `y`",
    claims: [claim("c2", "src/b.ts:4")],
    verdicts: [{ id: "c2", verdict: "refuted", evidence: "src/b.ts:4 reads `x`, not `y`" }],
  },
  {
    name: "reads a numbered line, backticks around the id and the verdict in capitals",
    reply: "3. `c3` UNVERIFIABLE: the file the claim cites is gone",
    claims: [claim("c3", "src/c.ts:1")],
    verdicts: [{ id: "c3", verdict: "unverifiable", evidence: "the file the claim cites is gone" }],
  },
  {
    name: "reads a full stop after a verdict written with a capital",
    reply: "c4: Confirmed. src/b.ts:1 holds it",
    claims: [claim("c4", "src/b.ts:1")],
    verdicts: [{ id: "c4", verdict: "confirmed", evidence: "src/b.ts:1 holds it" }],
  },
  {
    name: "reads a comma after the verdict",
    reply: "c4 refuted, src/b.ts:2 is a let",
    claims: [claim("c4", "src/b.ts:2")],
    verdicts: [{ id: "c4", verdict: "refuted", evidence: "src/b.ts:2 is a let" }],
  },
  {
    name: "reads a row of a markdown table, its other cells as the evidence",
    reply: "| id | verdict | evidence |\n|----|---------|----------|\n| c1 | confirmed | src/a.ts:3 | holds it |",
    claims: [claim("c1", "src/a.ts:3")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/a.ts:3 holds it" }],
  },
  {
    name: "reads a verdict in brackets",
    reply: "c2 (refuted) src/b.ts:4 reads x",
    claims: [claim("c2", "src/b.ts:4")],
    verdicts: [{ id: "c2", verdict: "refuted", evidence: "src/b.ts:4 reads x" }],
  },
  {
    name: "reads a bold id, then a long dash before the verdict",
    reply: "**c1** — confirmed — src/a.ts:1 holds it",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/a.ts:1 holds it" }],
  },
  {
    name: "reads a bold verdict written in capitals",
    reply: "c1 **Refuted**: src/a.ts:1 says otherwise",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "src/a.ts:1 says otherwise" }],
  },
  {
    name: "gives the verdicts in the order of the claims, not of the reply",
    reply: "b refuted — src/b.ts:2 is a let\na confirmed — src/a.ts:1 holds it",
    claims: [claim("a", "src/a.ts:1"), claim("b", "src/b.ts:2")],
    verdicts: [
      { id: "a", verdict: "confirmed", evidence: "src/a.ts:1 holds it" },
      { id: "b", verdict: "refuted", evidence: "src/b.ts:2 is a let" },
    ],
  },
  {
    name: "reports a claim with no line as unverifiable",
    reply: "c1 confirmed — src/a.ts:1 holds it",
    claims: [claim("c1", "src/a.ts:1"), claim("c2", "src/b.ts:1")],
    verdicts: [
      { id: "c1", verdict: "confirmed", evidence: "src/a.ts:1 holds it" },
      { id: "c2", verdict: "unverifiable", evidence: VERDICT_MISSING },
    ],
  },
  {
    name: "drops a line for an id it was not handed",
    reply: "zz confirmed — src/z.ts:1 made up\nc1 refuted — src/a.ts:3 says otherwise",
    claims: [claim("c1", "src/a.ts:3")],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "src/a.ts:3 says otherwise" }],
  },
  {
    name: "takes a confirmation that cites no path:line as unverifiable",
    reply: "c1 confirmed — looked right",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedUncited("looked right") }],
  },
  {
    name: "takes a confirmation that only echoes the prompt's example as unverifiable",
    reply: "c1 confirmed — src/app.ts:42",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedUncited("src/app.ts:42") }],
  },
  {
    name: "takes a confirmation that cites no file of the claim's refs as unverifiable",
    reply: "c1 confirmed — src/other.ts:9 holds it",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedOffRefs("src/other.ts:9 holds it") }],
  },
  {
    name: "takes a confirmation on another line of a file the refs cite",
    reply: "c1 confirmed — src/a.ts:12 holds it",
    claims: [claim("c1", "src/z.ts:2", "src/a.ts:5-9")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/a.ts:12 holds it" }],
  },
  {
    name: "takes a confirmation citing a file of the refs and another file",
    reply: "c1 confirmed — src/b.ts:3 defines it, used at src/a.ts:12",
    claims: [claim("c1", "src/a.ts:5")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/b.ts:3 defines it, used at src/a.ts:12" }],
  },
  {
    name: "takes a confirmation citing the mount's spelling of a ref's file",
    reply: "c1 confirmed — /workspace/src/a.ts:44 holds it",
    claims: [claim("c1", "src/a.ts:40")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "/workspace/src/a.ts:44 holds it" }],
  },
  {
    name: "takes a confirmation citing a ref's file in the mount's spelling, the ref relative",
    reply: "c1 confirmed — /workspace/src/x.ts:3 holds it",
    claims: [claim("c1", "src/x.ts:1")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "/workspace/src/x.ts:3 holds it" }],
  },
  {
    name: "takes a confirmation citing a ref's file after a leading ./",
    reply: "c1 confirmed — ./src/x.ts:3 holds it",
    claims: [claim("c1", "src/x.ts:1")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "./src/x.ts:3 holds it" }],
  },
  {
    name: "takes a confirmation citing a file a ref's path only ends as unverifiable",
    reply: "c1 confirmed — lib/a.ts:3 holds it",
    claims: [claim("c1", "a.ts:1")],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedOffRefs("lib/a.ts:3 holds it") }],
  },
  {
    name: "takes a confirmation citing a file that ends as a ref's path, in another folder, as unverifiable",
    reply: "c1 confirmed — tests/src/x.ts:3 holds it",
    claims: [claim("c1", "src/x.ts:1")],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: confirmedOffRefs("tests/src/x.ts:3 holds it") }],
  },
  {
    name: "keeps a refutation that cites nothing, a missing file being one",
    reply: "c1 refuted — no such file",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "no such file" }],
  },
  {
    name: "keeps the first line of an id given twice",
    reply: "c1 refuted — src/a.ts:3 says otherwise\nc1 confirmed — src/a.ts:4 holds it",
    claims: [claim("c1", "src/a.ts:3")],
    verdicts: [{ id: "c1", verdict: "refuted", evidence: "src/a.ts:3 says otherwise" }],
  },
  {
    name: "matches an id whatever its case, under the id it was handed",
    reply: "C1 confirmed — src/a.ts:1 holds it",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "confirmed", evidence: "src/a.ts:1 holds it" }],
  },
  {
    name: "reads no verdict out of prose that holds none",
    reply: "I checked the claims and they look plausible overall.",
    claims: [claim("c1", "src/a.ts:1")],
    verdicts: [{ id: "c1", verdict: "unverifiable", evidence: VERDICT_MISSING }],
  },
];
