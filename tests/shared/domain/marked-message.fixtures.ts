// The stored messages a marker opens, and the typed ones that only open with a bracket.
import { buildSnipNoticeMessage } from "../../../src/shared/domain/compaction.ts";
import { COMPACTED_HEADER, PLAN_REQUEST_OPENING } from "../../../src/shared/domain/markers.ts";
import { SUMMARY_PROMPT } from "../../../src/shared/domain/prompts.ts";
import type { SessionMsg } from "../../../src/shared/domain/types.ts";
import { buildVerifyRequest } from "../../../src/shared/domain/verifiers.ts";

export const MARKED_CASES: { name: string; content: string; marked: boolean }[] = [
  { name: "marks a turn's context message", content: "[turn-context] Context the turn-start checks added:\nsession resumed", marked: true },
  { name: "marks the summary of compacted turns", content: `${COMPACTED_HEADER}\nthe work so far`, marked: true },
  { name: "marks a turn's tool trace", content: "[tools] The tool calls of the answer below:\n- grep(path=src)", marked: true },
  { name: "leaves a typed request that opens with a bracket unmarked", content: "[bug] why does the parser fail?", marked: false },
  { name: "leaves a plain request unmarked", content: "how many sealed classes?", marked: false },
];

/** Messages, and whether the person typed them. */
export const TYPED_CASES: readonly { name: string; message: SessionMsg; typed: boolean }[] = [
  { name: "takes a plain request for a typed one", message: { role: "user", content: "fix the parser" }, typed: true },
  { name: "takes a request that opens with a bracket for a typed one", message: { role: "user", content: "[bug] why?" }, typed: true },
  { name: "leaves a marked message out", message: { role: "user", content: "[turn-context]\ndate" }, typed: false },
  { name: "leaves the carrying out of an approved plan out", message: { role: "user", content: `${PLAN_REQUEST_OPENING} Go.` }, typed: false },
  { name: "leaves the request of /summary out", message: { role: "user", content: SUMMARY_PROMPT }, typed: false },
  { name: "leaves the request of /verify out", message: { role: "user", content: buildVerifyRequest("") }, typed: false },
  { name: "leaves an answer out", message: { role: "assistant", content: "Done." }, typed: false },
  { name: "leaves a blank message out", message: { role: "user", content: " \n" }, typed: false },
];

const HEAD: SessionMsg = { role: "system", content: "head" };
const CONTEXT: SessionMsg = { role: "user", content: "[turn-context] Context the turn-start checks added:\nsession resumed" };
const REQUEST: SessionMsg = { role: "user", content: "now add a test" };
const ANSWER: SessionMsg = { role: "assistant", content: "done" };

/** Buffers and how many messages at their end are the request still waiting for its answer. */
export const PENDING_CASES: { name: string; messages: SessionMsg[]; length: number }[] = [
  { name: "counts the request and its turn context at the end of the buffer", messages: [HEAD, ANSWER, CONTEXT, REQUEST], length: 2 },
  { name: "counts a request stored without a turn context", messages: [HEAD, ANSWER, REQUEST], length: 1 },
  { name: "counts nothing when the buffer ends on an answer", messages: [HEAD, REQUEST, ANSWER], length: 0 },
  { name: "counts nothing when the buffer ends on a message of the harness", messages: [HEAD, REQUEST, buildSnipNoticeMessage()], length: 0 },
  { name: "counts nothing when the buffer ends on a marked user message", messages: [HEAD, ANSWER, CONTEXT], length: 0 },
  { name: "counts a request the program sent: a turn answers it", messages: [HEAD, ANSWER, { role: "user", content: SUMMARY_PROMPT }], length: 1 },
  { name: "never counts the head of the buffer", messages: [REQUEST], length: 0 },
  { name: "never counts the head as the turn context of the request", messages: [CONTEXT, REQUEST], length: 1 },
];
