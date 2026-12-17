// The answers the chain of a batch reads: dev-implement's and dev-batches' JSON, dev-verify's text.
import type { ChainAnswer } from "../../../../src/shared/domain/dev/chain-answers.ts";
import { batchValidOpening, verdictWrittenLine } from "../../../../src/shared/domain/dev/markers.ts";

export const ANSWER_CASES: ReadonlyArray<{ name: string; payload: string; expected: ChainAnswer | null }> = [
  { name: "reads the lines", payload: '{"lines":["a",2]}', expected: { lines: ["a", "2"] } },
  {
    name: "reads the crew named next, its input as given",
    payload: '{"lines":[],"next":{"crew":"dev-verify","input":{"batch":"F1"}}}',
    expected: { lines: [], next: { crew: "dev-verify", input: { batch: "F1" } } },
  },
  { name: "reads the commit of a close", payload: '{"lines":["x"],"hash":"1a2b3c4"}', expected: { lines: ["x"], hash: "1a2b3c4" } },
  { name: "leaves out a hash git did not give", payload: '{"lines":["x"],"hash":""}', expected: { lines: ["x"] } },
  { name: "reads no hash off the printed lines", payload: '{"lines":["✓ committed 1a2b3c4 on main: 1 file(s)"]}', expected: { lines: ["✓ committed 1a2b3c4 on main: 1 file(s)"] } },
  { name: "answers null for a plain text", payload: "GATE — batch F1: RED", expected: null },
  { name: "answers null for a JSON without lines", payload: '{"ok":true}', expected: null },
  { name: "answers null for a JSON null", payload: "null", expected: null },
];

const WRITTEN = verdictWrittenLine("w/demo/DEMO-VERIFY-F1.md", "w/demo/capture-F1");
const VALID = `${batchValidOpening("F1")} The close commits`;

export const AUDIT_CASES: ReadonlyArray<{ name: string; text: string; expected: { batch: string; plan: string } | null }> = [
  { name: "reads the batch and the plan off the lines dev-verify writes", text: `GREEN\n${WRITTEN}\n${VALID}`, expected: { batch: "F1", plan: "w/demo/DEMO-PLAN.md" } },
  {
    name: "reads the plan of a work folder with a space",
    text: `${verdictWrittenLine("my notes/demo/DEMO-VERIFY-F1.md", "my notes/demo/capture-F1")}\n${VALID}`,
    expected: { batch: "F1", plan: "my notes/demo/DEMO-PLAN.md" },
  },
  { name: "reads nothing without the verdict file's line", text: VALID, expected: null },
  { name: "reads nothing of a VALID line before the verdict file's", text: `${VALID}\n${WRITTEN}`, expected: null },
  { name: "reads nothing of another batch's VALID line", text: `${WRITTEN}\n${batchValidOpening("F2")}`, expected: null },
  { name: "reads nothing of a VALID line quoted inside a line", text: `${WRITTEN}\n  says ${VALID}`, expected: null },
];
