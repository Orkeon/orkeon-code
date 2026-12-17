// The conversation /copy reads, and the fakes runCopy is run over.
import type { SessionMsg } from "../../../../src/shared/domain/types.ts";
import { FakeFiles } from "../../../support/doubles/fake-files.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { FakeSessionStore } from "../../../support/doubles/fake-session-store.ts";

/** Two answers, then a request not answered yet. */
export const CONVERSATION: readonly SessionMsg[] = [
  { role: "user", content: "first" }, { role: "assistant", content: "one" },
  { role: "user", content: "second" }, { role: "assistant", content: "two\nlines" },
  { role: "user", content: "third" },
];

/** The fakes over a conversation, and the lines printed. */
export function copyDeps(messages: readonly SessionMsg[] = CONVERSATION) {
  const session = new FakeSessionStore();
  session.messages = [...messages];
  const printed: string[] = [];
  return { session, files: new FakeFiles(), log: new FakeLogger(), printed, write: (line: string) => void printed.push(line) };
}

export const PRINTED = ["── last assistant output (full) ──", "two\nlines"];
export const IN_FILE = "(select in your terminal to copy — headless REPL has no OS clipboard) It is also in /output/copy.txt (mounted volume).";
export const PRINTED_ONLY = "(select in your terminal to copy — headless REPL has no OS clipboard)";
