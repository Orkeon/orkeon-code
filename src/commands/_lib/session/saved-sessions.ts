// The saved sessions as /resume shows them: each one read once for what it is recognised by, the ones a choice names,
// how old they read. Lives under commands/_lib/ — the loader's SearchPattern is "*.cmd.ts", so this file is never
// loaded as a command.

import type { Clock, SavedSessionRef, SessionHistory } from "../../../shared/application/ports.ts";
import { describeSession, matchesSearch } from "../../../shared/domain/saved-session.ts";
import { JUST_NOW, NO_REQUEST, daysAgo, hoursAgo, minutesAgo, unreadableSession } from "./messages.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";

/** The newest sessions read, offered and searched: as many as the launcher keeps by default. */
export const READ_SESSIONS = 50;
/** A choice of that many characters that starts an id names that session, whatever words hold it. */
export const SURE_ID_CHARS = 8;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Past that many days, a session is shown with its date. */
const MAX_DAYS_AGO = 30;

export interface SavedSession {
  ref: SavedSessionRef;
  /** What it is recognised by, on one line. */
  heading: string;
  title: string;
  requests: readonly string[];
  lastRequest: string;
  lastAnswer: string;
  /** null when the file could not be read. */
  count: number | null;
}

/** The session at `ref`; one that cannot be read says why in its heading. */
async function readSession(history: Pick<SessionHistory, "read">, ref: SavedSessionRef): Promise<SavedSession> {
  try {
    const { title, messages } = await history.read(ref);
    const outline = describeSession(title, messages);
    return { ref, title, ...outline, heading: outline.heading || NO_REQUEST };
  } catch (e: any) {
    const reason = firstLineOf(e);
    return { ref, heading: unreadableSession(reason), title: "", requests: [], lastRequest: "", lastAnswer: "", count: null };
  }
}

export async function readSessions(history: Pick<SessionHistory, "read">, refs: readonly SavedSessionRef[]): Promise<SavedSession[]> {
  const sessions: SavedSession[] = [];
  for (const ref of refs) sessions.push(await readSession(history, ref));
  return sessions;
}

/** The sessions `choice` names among `refs`, newest first. Digits alone are a number (1 is the newest), else the start
 *  of an id, never words. A choice of SURE_ID_CHARS or more that starts an id names that session alone; else the
 *  sessions whose id it starts and those whose title and requests hold each of its words, case and accents aside. Past
 *  the newest READ_SESSIONS, the number and the id alone are looked at. */
export async function findSessions(history: Pick<SessionHistory, "read">, refs: readonly SavedSessionRef[], choice: string): Promise<SavedSession[]> {
  const digits = /^\d+$/.test(choice);
  const numbered = /^[1-9]\d*$/.test(choice) ? refs[Number(choice) - 1] : undefined;
  if (numbered !== undefined) return readSessions(history, [numbered]);

  const named = refs.filter((ref) => ref.id.toLowerCase().startsWith(choice.toLowerCase()));
  if (digits || (choice.length >= SURE_ID_CHARS && named.length > 0)) return readSessions(history, named);

  const recent = await readSessions(history, refs.slice(0, READ_SESSIONS));
  const older = named.filter((ref) => refs.indexOf(ref) >= READ_SESSIONS);
  return [...recent.filter((s) => named.includes(s.ref) || matchesSearch(s, choice)), ...await readSessions(history, older)];
}

/** How long ago `savedAt` was, in the largest unit that fits; its date past a month. */
export function savedAge(savedAt: Date, clock: Clock): string {
  const elapsed = clock().getTime() - savedAt.getTime();
  if (elapsed < MINUTE) return JUST_NOW;
  if (elapsed < HOUR) return minutesAgo(Math.floor(elapsed / MINUTE));
  if (elapsed < DAY) return hoursAgo(Math.floor(elapsed / HOUR));
  const days = Math.floor(elapsed / DAY);
  return days <= MAX_DAYS_AGO ? daysAgo(days) : savedAt.toISOString().slice(0, 10);
}
