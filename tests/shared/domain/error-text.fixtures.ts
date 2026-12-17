// The cases of errorText: what is thrown and the one line it gives.
import { ERROR_TEXT_CHARS } from "../../../src/shared/domain/error-text.ts";

export interface ErrorTextCase { name: string; error: unknown; expected: string }

const LONG = "a".repeat(ERROR_TEXT_CHARS + 100);

/** What the runtime throws for a reply cut short (Orkeon #353, JsLlmFacade.DescribeUnparsableReply), at its
 *  longest: .NET's own message for an open object, six-digit token counts, then the reply's first and last 200
 *  characters, each cut with its `...`. */
const CUT_REPLY =
  "ctx.llm.extract: the provider returned non-JSON content (cut short: the output budget ran out); " +
  "JSON error at line 1, byte 131072: Expected depth to be zero at the end of the JSON payload. There is an open " +
  "JSON object or array that should be closed. LineNumber: 0 | BytePositionInLine: 131071. " +
  "[finish_reason: length, prompt_tokens: 184320, completion_tokens: 131072, reasoning_tokens: 129876]. " +
  `Reply (131071 chars) starts: {"steps":[${"s".repeat(190)}... ... ends: ...${"e".repeat(190)}"last step`;

export const ERROR_TEXT_CASES: readonly ErrorTextCase[] = [
  {
    name: "keeps the raw reply quoted after a line break, on the same line",
    error: new Error('ctx.llm.extract: provider returned non-JSON content. Raw: {\n  "steps": [\n    "a\\$"'),
    expected: 'ctx.llm.extract: provider returned non-JSON content. Raw: { "steps": [ "a\\$"',
  },
  {
    name: "keeps the end of a reply cut short, quoted after its start and the tokens spent",
    error: new Error(CUT_REPLY),
    expected: CUT_REPLY,
  },
  { name: "takes a thrown string as it is", error: "not JSON", expected: "not JSON" },
  { name: "drops the blanks at both ends", error: new Error("\n  bad json \n"), expected: "bad json" },
  {
    name: `cuts a message over ${ERROR_TEXT_CHARS} characters with an ellipsis`,
    error: new Error(LONG),
    expected: `${"a".repeat(ERROR_TEXT_CHARS - 1)}…`,
  },
];

/** What is thrown, and its first line. */
export const FIRST_LINE_CASES: ReadonlyArray<{ name: string; error: unknown; expected: string }> = [
  { name: "keeps the first line of an Error's message, as it is", error: new Error("no such file \n  at read"), expected: "no such file " },
  { name: "reads a thrown text", error: "refused\nby the host", expected: "refused" },
  { name: "reads the message of a thrown object that is no Error", error: { message: "timed out\nafter 5 s" }, expected: "timed out" },
  { name: "is empty for an Error without a message", error: new Error(), expected: "" },
  { name: "reads null by its text", error: null, expected: "null" },
];
