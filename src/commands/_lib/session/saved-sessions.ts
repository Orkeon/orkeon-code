// The saved sessions of this project as /resume reads them: the files the launcher keeps on /session-history, what each
// one is recognised by (its title, else the first request typed in it), and the ones a choice names. Lives under
// commands/_lib/ — the loader's SearchPattern is "*.cmd.ts", so this file is never loaded as a command.

import type { Clock, Files } from "../../../shared/application/ports.ts";
import { isMarkedMessage } from "../../../shared/domain/marked-message.ts";
import { JUST_NOW, NO_REQUEST, daysAgo, hoursAgo, minutesAgo, unreadableSession } from "./messages.ts";
import { CARRY_OUT_PLAN } from "./prompts.ts";

/** Where the launcher mounts the project's saved sessions. */
export const HISTORY_ROOT = "/session-history";
/** The newest sessions read, offered and searched: as many as the launcher keeps by default. */
export const READ_SESSIONS = 50;
/** The names listed at most. */
const MAX_LISTED = 500;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Past that many days, a session is shown with its date. */
const MAX_DAYS_AGO = 30;

export interface SavedSession {
  /** The file's name under HISTORY_ROOT. */
  name: string;
  id: string;
  savedAt: Date;
  /** What it is recognised by, on one line: its title, else its first request. */
  heading: string;
  /** The title and every request typed, what a search reads. */
  searched: string;
  /** The last request typed and the last answer, on one line each; "" when there is none. */
  lastRequest: string;
  lastAnswer: string;
  /** null when the file could not be read. */
  messages: number | null;
}

/** `<yyyymmddTHHMMSSZ>-<id>.json`, as the launcher names a saved session. */
const SAVED_NAME = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z-(.+)\.json$/;

/** The sentence that opens the request the program writes after an approved plan: a later wording keeps it. */
const PLAN_REQUEST_OPENING = CARRY_OUT_PLAN.slice(0, CARRY_OUT_PLAN.indexOf(".") + 1);

/** Whether the program wrote `content`, not the person nor the model's answer. */
const writtenByProgram = (content: string): boolean => isMarkedMessage(content) || content.startsWith(PLAN_REQUEST_OPENING);

const oneLine = (text: unknown): string => String(text ?? "").replace(/\s+/g, " ").trim();
const fold = (text: string): string => text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
const idOf = (name: string): string => SAVED_NAME.exec(name)![7];

/** The saved sessions' file names, newest first; null when the history is not mounted. */
export async function savedNames(files: Pick<Files, "list">): Promise<string[] | null> {
  try {
    return (await files.list(HISTORY_ROOT, MAX_LISTED))
      // A name, or a path when the host lists paths.
      .map((n) => n.replace(/\/$/, "").split("/").pop() ?? "")
      .filter((n) => SAVED_NAME.test(n))
      .sort()
      .reverse();
  } catch {
    return null;
  }
}

/** The saved session in the file `name`; one that cannot be read says why in its heading. */
async function readSaved(files: Pick<Files, "read">, name: string): Promise<SavedSession> {
  const [, year, month, day, hour, minute, second, id] = SAVED_NAME.exec(name)!;
  const savedAt = new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +second));
  const file = { name, id, savedAt };
  try {
    const saved = JSON.parse(await files.read(`${HISTORY_ROOT}/${name}`));
    const messages: any[] = Array.isArray(saved?.Messages) ? saved.Messages : [];
    const said = (role: string): string[] => messages
      .filter((m) => String(m?.Role).toLowerCase() === role && !writtenByProgram(String(m?.Content ?? "")))
      .map((m) => oneLine(m.Content))
      .filter((text) => text.length > 0);
    const requests = said("user");
    const title = oneLine(saved?.Title);
    return {
      ...file,
      heading: title || requests[0] || NO_REQUEST,
      searched: [title, ...requests].join("\n"),
      lastRequest: requests.at(-1) ?? "",
      lastAnswer: said("assistant").at(-1) ?? "",
      messages: messages.length,
    };
  } catch (e: any) {
    const reason = String(e?.message ?? e).split("\n")[0];
    return { ...file, heading: unreadableSession(reason), searched: "", lastRequest: "", lastAnswer: "", messages: null };
  }
}

export async function readSessions(files: Pick<Files, "read">, names: readonly string[]): Promise<SavedSession[]> {
  const sessions: SavedSession[] = [];
  for (const name of names) sessions.push(await readSaved(files, name));
  return sessions;
}

/** The sessions `choice` names, newest first: the one of that number (1 is the newest), else those whose id starts with
 *  it or whose title and requests hold each of its words, case and accents aside. Past the newest READ_SESSIONS, the
 *  id alone is looked at. */
export async function findSessions(files: Pick<Files, "read">, names: readonly string[], choice: string): Promise<SavedSession[]> {
  const recent = names.slice(0, READ_SESSIONS);
  if (/^[1-9]\d?$/.test(choice) && Number(choice) <= recent.length) {
    return readSessions(files, [recent[Number(choice) - 1]]);
  }
  const words = fold(choice).split(/\s+/);
  const named = (id: string): boolean => id.startsWith(choice);
  const holds = (text: string): boolean => words.every((word) => text.includes(word));
  const matches = (await readSessions(files, recent)).filter((s) => named(s.id) || holds(fold(s.searched)));
  const older = names.slice(READ_SESSIONS).filter((name) => named(idOf(name)));
  return [...matches, ...await readSessions(files, older)];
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
