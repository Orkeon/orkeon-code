// A session the REPL saved: the names of its files, what it is recognised by (its title, else the first request typed in
// it), what a search reads, and when a newer version of it holds an older one. Pure.
import { COMPACTED_HEADER, SUMMARY_REQUEST_LABEL } from "./markers.ts";
import { isTypedRequest } from "./marked-message.ts";
import { foldText, oneLine } from "./text.ts";
import type { SessionMsg } from "./types.ts";

// ── The file names ──────────────────────────────────────────────────────

/** `<yyyymmddTHHMMSSZ>-<id>.json`, as the launcher names a session of the history, and `<stamp>-archived.json`, as
 *  /resume names the one it leaves. */
const SAVED_NAME = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z-(.+)\.json$/;
const ARCHIVED = "archived";

export interface SavedName {
  /** The id the name holds, a collision suffix (`-2`) included. */
  id: string;
  savedAt: Date;
}

/** What the name of a saved session's file says; null for any other file. */
export function parseSavedName(name: string): SavedName | null {
  const m = SAVED_NAME.exec(name);
  if (m === null) return null;
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
  return { id: m[7], savedAt: new Date(Date.UTC(year, month - 1, day, hour, minute, second)) };
}

/** When /resume archived the session of that file; null for any other file, `last.json` first. */
export function archivedAt(name: string): Date | null {
  const saved = parseSavedName(name);
  return saved?.id === ARCHIVED ? saved.savedAt : null;
}

/** An instant as the names carry it: `20261024T100000Z`. */
export const savedStamp = (at: Date): string => `${at.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;

/** The archive of the session saved at `own`, left at `at`: beside it, a second later while `taken` holds that path. */
export function archivePath(own: string, at: Date, taken: readonly string[]): string {
  const path = `${own.slice(0, own.lastIndexOf("/") + 1)}${savedStamp(at)}-${ARCHIVED}.json`;
  return taken.includes(path) ? archivePath(own, new Date(at.getTime() + 1000), taken) : path;
}

/** A session id as a file name holds it (the launcher's rule). */
export const idInName = (id: string): string => id.replace(/[^A-Za-z0-9._-]/g, "_");

// ── What a session is recognised by ─────────────────────────────────────

export interface SessionOutline {
  /** Its title, else its first request, else what its summary says was asked, on one line; "" when nothing was asked. */
  heading: string;
  /** Every request typed, as typed. */
  requests: readonly string[];
  /** The last request typed and the last answer given after it, on one line each; "" when there is none. */
  lastRequest: string;
  lastAnswer: string;
  /** How many messages it holds. */
  count: number;
}

export function describeSession(title: string, messages: readonly SessionMsg[]): SessionOutline {
  const requests = messages.filter(isTypedRequest);
  const last = requests.at(-1);
  const before = requests.length === 0 ? messages : messages.slice(0, messages.indexOf(requests[0]));
  const answers = last === undefined ? [] : messages.slice(messages.lastIndexOf(last) + 1).filter(isAnswer);
  return {
    heading: oneLine(title) || compactedRequest(before) || textOf(requests[0]),
    requests: requests.map((m) => m.content),
    lastRequest: textOf(last),
    lastAnswer: textOf(answers.at(-1)),
    count: messages.length,
  };
}

const isAnswer = (message: SessionMsg): boolean => message.role === "assistant" && message.content.trim().length > 0;
const textOf = (message: SessionMsg | undefined): string => (message === undefined ? "" : oneLine(message.content));

/** What a list number, a heading or an emphasis puts before a line of the summary. */
const LINE_MARKUP = /^\s*(?:#+\s+)?(?:\*\*)?(?:\d+[.)]\s+|[-*]\s+)?/;

/** What was asked, from the summary among `messages`, whose requests are gone; "" without one. */
function compactedRequest(messages: readonly SessionMsg[]): string {
  const summary = messages.find((m) => m.content.startsWith(COMPACTED_HEADER));
  if (summary === undefined) return "";
  for (const line of summary.content.slice(COMPACTED_HEADER.length).split("\n")) {
    const text = oneLine(line.replace(LINE_MARKUP, "").replaceAll("**", ""));
    const asked = text.startsWith(SUMMARY_REQUEST_LABEL) ? text.slice(SUMMARY_REQUEST_LABEL.length).trim() : text;
    // The label alone, a heading without its colon included: what was asked is on a line below.
    if (asked.length > 0 && `${asked}:` !== SUMMARY_REQUEST_LABEL) return asked;
  }
  return "";
}

/** Whether the title and the requests of a session hold each word of `words`, in any order, case and accents aside. */
export function matchesSearch(session: { title: string; requests: readonly string[] }, words: string): boolean {
  const text = foldText([session.title, ...session.requests].join("\n"));
  return foldText(oneLine(words)).split(" ").every((word) => text.includes(word));
}

// ── The versions of one session ─────────────────────────────────────────

/** Whether `newer` goes on from `older`: it holds every message of it, in its place. */
export function goesOnFrom(newer: readonly SessionMsg[], older: readonly SessionMsg[]): boolean {
  return older.every((m, i) => newer[i]?.role === m.role && newer[i].content === m.content);
}
