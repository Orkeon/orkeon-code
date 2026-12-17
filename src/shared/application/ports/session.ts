// The session port: the conversation buffer, the state bag and the context window's budget.
// Types only, re-exported by ../ports.ts.

import type { SessionMsg } from "../../domain/types.ts";

/** A conversation-buffer entry as the session holds it. Its field casing is the
 *  runtime's, so it is read through `SessionMessages.messages`; written back as
 *  read, it stays untouched. */
export type StoredMessage = unknown;

/** The conversation buffer, read once. */
export interface SessionMessages {
  /** Each entry as stored, in order. */
  stored: StoredMessage[];
  /** The same entries, as role and content. */
  messages: SessionMsg[];
}

/** The tokens of the context window by kind of entry (Orkeon #226). */
export interface TokenKinds {
  system: number;
  user: number;
  assistant: number;
  tool: number;
  other: number;
}

/** Tokens used in the context window, and the window's size; by kind when the host reports it. */
export interface TokenBudget {
  used: number;
  window: number;
  byKind?: TokenKinds;
}

/** What a snip of the conversation buffer removed and kept, in entries. */
export interface SnipResult {
  removed: number;
  retained: number;
}

/** The session saved now, and a saved one loaded in place (Orkeon #227): served while the host persists the
 *  session per project (`Orkeon:Cli:Session:Persist`), at virtual paths the file system mounts. */
export interface SessionSwitch {
  /** Write the session now: to its own file, resolving to that virtual path, or to `path` in the same shape. */
  save(path?: string): Promise<string>;
  /** Swap the buffer, the state bag, the id and the title for those of the file at `path`; resolves to the number
   *  of messages loaded. A missing, unreadable or ill-shaped file rejects and the session stays as it was. */
  load(path: string): Promise<number>;
}

/** A saved session, found and not read yet. */
export interface SavedSessionRef {
  /** The virtual path `SessionSwitch.load` takes. */
  path: string;
  /** The session's id as a file name holds it: what `orkeon-code --resume` takes. */
  id: string;
  savedAt: Date;
}

/** What a saved session holds; "" for a session without a title. */
export interface SavedConversation {
  title: string;
  messages: SessionMsg[];
}

/** The sessions of this project kept outside the one open now. */
export interface SessionHistory {
  /** Newest first, the session of now left out. One entry a session: an older version of one is listed besides only
   *  when the newer does not go on from it (it was cleared, rewound or compacted since). Null when no history is
   *  mounted. */
  list(): Promise<SavedSessionRef[] | null>;
  /** Rejects on a file that cannot be read, or is no saved session. */
  read(session: SavedSessionRef): Promise<SavedConversation>;
}

/** A command whose work writes the conversation when it ends. */
export interface ConversationWriter {
  command: string;
  ticket: string;
  /** It waits for its turn: nothing ran yet. */
  waiting: boolean;
}

/** What is writing the conversation of now: swapped meanwhile, the answer would land in another session. */
export interface SessionActivity {
  /** The running command, else the first one that waits; null when the conversation is at rest. */
  writer(): ConversationWriter | null;
}

/** The session: its conversation buffer, its state bag (string values that survive
 *  crew runs; `reset` clears them all, and /clear writes the permission mode and the
 *  /model choice back), the context window's budget and the session's title. */
export interface SessionStore {
  readMessages(): Promise<SessionMessages>;
  /** Replace the conversation buffer. */
  writeMessages(messages: readonly StoredMessage[]): Promise<void>;
  /** Add one entry at the end of the buffer, which is neither read nor rewritten (Orkeon #263). */
  appendMessage(role: string, content: string): Promise<void>;
  /** Empty the conversation buffer; resolves to how many entries it removed. */
  reset(): Promise<number>;
  /** Cut the buffer down to its head and its last `turns` turns as the runtime counts them (Orkeon #287): a turn opens
   *  at each user message, the stored [turn-context] included, and is never split. Fewer turns than asked, or none
   *  after the head, leave the buffer untouched (0 removed). */
  snip(turns: number): Promise<SnipResult>;
  setTitle(title: string): Promise<void>;
  /** A state value; null when unset. */
  readState(key: string): Promise<string | null>;
  /** Several state values in one read (Orkeon #263): every key asked, null when unset. */
  readStates(keys: readonly string[]): Promise<Record<string, string | null>>;
  /** Set a state value; null removes the key. Throws when the store refuses the write. */
  writeState(key: string, value: string | null): Promise<void>;
  readBudget(): Promise<TokenBudget>;
}
