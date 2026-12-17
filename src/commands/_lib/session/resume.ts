// /resume — the saved sessions of this project, and the one to bring back. The runtime saves the conversation after each
// turn and when the REPL ends (Persist), outside the project; the next start of `orkeon-code` moves it to the project's
// history and starts fresh. `/resume` opens a panel to pick one, or lists them on a console without panels, as `/resume
// show` does anywhere; `/resume <words | n | id>` loads the one it names, and asks which when several match. The load is
// in place (Orkeon #227): the session of now is archived beside its own file first, then the chosen file replaces the
// buffer, the state bag, the id and the title. The session left is listed at once (the SessionHistory port reads the
// archives too). Nothing is loaded while a turn writes the conversation: its answer would land in the session loaded.
// Lives under commands/_lib/ — the loader's SearchPattern is "*.cmd.ts", so this file is never loaded as a command.

import type {
  Chooser, Clock, SavedSessionRef, SessionActivity, SessionHistory, SessionStore, SessionSwitch,
} from "../../../shared/application/ports.ts";
import { archivePath, goesOnFrom } from "../../../shared/domain/saved-session.ts";
import { LOADED_SESSION_STATE_KEY } from "../../../shared/domain/session-keys.ts";
import { cutAtWord } from "../../../shared/domain/text.ts";
import type { SessionMsg } from "../../../shared/domain/types.ts";
import type { CommandView } from "../view.ts";
import {
  EMPTY_BUFFER, HISTORY_NOT_MOUNTED_TO_LIST, HISTORY_NOT_MOUNTED_TO_LOAD, HOW_TO_RESUME, NOTHING_TO_LOAD, NO_SAVED_SESSIONS,
  NO_SWITCH, RESUME_LEFT, alreadyLoaded, bufferTail, conversationBusy, loadFailed, noSavedSession, resumeChoice, resumeMatches,
  savedSessionsHeader, sessionHeading, sessionLoaded, sessionOption, severalSessions,
} from "./messages.ts";
import { READ_SESSIONS, SURE_ID_CHARS, findSessions, readSessions, savedAge } from "./saved-sessions.ts";
import type { SavedSession } from "./saved-sessions.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";

/** The newest sessions listed without a panel; the launcher's --resume lists them all. */
export const SHOWN_SESSIONS = 10;
/** `/resume show`: the list, where a bare /resume opens a panel. */
const SHOW = "show";
const TAIL_TURNS = 3;
/** The columns of the panel's question, and of a row of the list with its other cells at their widest. */
const COLUMNS = 80;
const OTHER_CELLS = 37;
/** The lengths a heading of the panel, the request shown after it and a turn shown after a load are cut at. */
const HEADING_CHARS = 70;
const LAST_REQUEST_CHARS = 60;
const TURN_CHARS = 300;

export interface ResumeDeps {
  history: SessionHistory;
  session: Pick<SessionStore, "readMessages" | "readState" | "writeState">;
  activity: SessionActivity;
  /** The session saved and loaded in place; absent when the host does not persist the session. */
  switch?: SessionSwitch;
  clock: Clock;
  /** The console's panel, for a pick among several sessions. */
  chooser?: Chooser;
}

export type SessionRow = { n: string; session: string; saved: string; messages: string; id: string };

/** The saved sessions, and the conversation of now beside them. */
interface Listing {
  refs: readonly SavedSessionRef[];
  /** The ones this session holds whole: loading one would bring nothing back. */
  open: readonly SavedSessionRef[];
  /** The buffer, read once; null when it cannot be read. */
  buffer: readonly SessionMsg[] | null;
}

const countOf = (s: SavedSession): string => (s.count === null ? "?" : String(s.count));
/** The number `/resume <n>` takes. */
const numberOf = (listing: Listing, s: SavedSession): number => listing.refs.indexOf(s.ref) + 1;
const headingOf = (listing: Listing, s: SavedSession, max: number): string =>
  cutAtWord(sessionHeading(s.heading, listing.open.includes(s.ref)), max);

/** How many sessions a panel or a search of words looks at, when it leaves older ones out; 0 when it sees them all. */
const limitOf = (listing: Listing): number => (listing.refs.length > READ_SESSIONS ? READ_SESSIONS : 0);

/** The versions of the loaded session the buffer goes on from. Its id alone does not tell: /clear, /rewind and a
 *  compaction keep it, and the saved version then holds what the buffer lost. */
async function openAmong(deps: ResumeDeps, refs: readonly SavedSessionRef[], buffer: readonly SessionMsg[] | null): Promise<SavedSessionRef[]> {
  const loaded = await deps.session.readState(LOADED_SESSION_STATE_KEY).catch(() => null);
  const open: SavedSessionRef[] = [];
  if (buffer === null || loaded === null) return open;
  for (const ref of refs.filter((r) => r.id === loaded)) {
    const saved = await deps.history.read(ref).catch(() => null);
    if (saved !== null && goesOnFrom(buffer, saved.messages)) open.push(ref);
  }
  return open;
}

/** Why nothing can be loaded now; null when the conversation is at rest. */
function busyLine(deps: ResumeDeps): string | null {
  const writer = deps.activity.writer();
  return writer === null ? null : conversationBusy(writer.command, writer.ticket, writer.waiting);
}

/** Archive the session of now beside its own file; "" when it holds no message, and there is nothing to keep. */
async function archiveCurrent(deps: ResumeDeps, host: SessionSwitch, listing: Listing): Promise<string> {
  // A buffer that cannot be read is archived: losing it would cost more than an empty archive.
  if (listing.buffer?.length === 0) return "";
  return host.save(archivePath(await host.save(), deps.clock(), listing.refs.map((ref) => ref.path)));
}

/** Load `saved` in place, the session of now archived first; one the session of now holds whole is left alone. */
async function loadSaved(deps: ResumeDeps, listing: Listing, saved: SavedSession): Promise<CommandView> {
  const heading = cutAtWord(saved.heading, HEADING_CHARS);
  if (listing.open.includes(saved.ref)) return { text: alreadyLoaded(heading) };
  if (deps.switch === undefined) return { text: NO_SWITCH };
  // Read at the load: a turn may have started while the panel was open.
  const busy = busyLine(deps);
  if (busy !== null) return { text: busy };
  let archive = "";
  try {
    archive = await archiveCurrent(deps, deps.switch, listing);
    const count = await deps.switch.load(saved.ref.path);
    await deps.session.writeState(LOADED_SESSION_STATE_KEY, saved.ref.id).catch(() => undefined);
    return {
      text: sessionLoaded(heading, count, cutAtWord(saved.lastRequest, TURN_CHARS), cutAtWord(saved.lastAnswer, TURN_CHARS), archive !== ""),
    };
  } catch (e: any) {
    const reason = firstLineOf(e);
    return { text: loadFailed(heading, reason, archive) };
  }
}

/** Whether a pick can be offered and then loaded. */
const canPick = (deps: ResumeDeps): deps is ResumeDeps & { chooser: Chooser } =>
  deps.chooser?.interactive === true && deps.switch !== undefined && deps.activity.writer() === null;

/** The panel over `sessions`. It numbers its own rows: `numbered` puts each session's number of the list in its label,
 *  where the rows are some of the sessions only. The session of now is marked in its label, never as the panel's
 *  current option: the cursor would open on the one session there is no use picking. */
async function pickSession(
  deps: ResumeDeps & { chooser: Chooser }, listing: Listing, message: string, sessions: readonly SavedSession[], numbered: boolean,
): Promise<CommandView> {
  const ages = sessions.map((s) => savedAge(s.ref.savedAt, deps.clock));
  const ageWidth = Math.max(...ages.map((age) => age.length));
  const countWidth = Math.max(...sessions.map((s) => countOf(s).length));
  const numberWidth = Math.max(...sessions.map((s) => String(numberOf(listing, s)).length));
  const options = sessions.map((s, i) => ({
    value: s.ref.path,
    label: sessionOption({
      number: numbered ? String(numberOf(listing, s)).padEnd(numberWidth) : "",
      age: ages[i].padEnd(ageWidth),
      count: countOf(s).padStart(countWidth),
      heading: headingOf(listing, s, HEADING_CHARS),
      last: s.lastRequest === s.heading ? "" : cutAtWord(s.lastRequest, LAST_REQUEST_CHARS),
    }),
  }));
  const answer = await deps.chooser.choose({ message, options });
  const picked = sessions.find((s) => s.ref.path === answer?.value);
  return picked ? loadSaved(deps, listing, picked) : { text: RESUME_LEFT };
}

/** One row per session, a line of 80 columns: the heading is cut, and the id at the length that names it. */
function rowsOf(deps: ResumeDeps, listing: Listing, sessions: readonly SavedSession[]): SessionRow[] {
  return sessions.map((s) => ({
    n: String(numberOf(listing, s)),
    session: headingOf(listing, s, COLUMNS - OTHER_CELLS),
    saved: savedAge(s.ref.savedAt, deps.clock),
    messages: countOf(s),
    id: s.ref.id.slice(0, SURE_ID_CHARS),
  }));
}

/** The session `choice` names loaded in place; several are offered in the panel, or listed without one. */
async function resumeChosen(deps: ResumeDeps, listing: Listing, choice: string): Promise<CommandView> {
  const found = await findSessions(deps.history, listing.refs, choice);
  if (found.length === 0) return { text: noSavedSession(choice, /^\d+$/.test(choice) ? 0 : limitOf(listing)) };
  if (found.length === 1) return loadSaved(deps, listing, found[0]);
  if (canPick(deps)) return pickSession(deps, listing, cutAtWord(resumeMatches(choice, limitOf(listing)), COLUMNS), found, true);
  const busy = busyLine(deps);
  return {
    lines: [...(busy === null ? [] : [busy]), severalSessions(found.length, choice, limitOf(listing), Math.max(0, found.length - SHOWN_SESSIONS))],
    table: rowsOf(deps, listing, found.slice(0, SHOWN_SESSIONS)),
    text: HOW_TO_RESUME,
  };
}

/** The current buffer's last turns, under the listing. */
function currentSession(messages: readonly SessionMsg[]): string {
  const tail = messages.slice(-TAIL_TURNS)
    .map((m) => `  ${m.role}: ${m.content.slice(0, 200)}${m.content.length > 200 ? "…" : ""}`);
  return messages.length === 0 ? EMPTY_BUFFER : bufferTail(messages.length, tail);
}

/** The newest sessions, then the current buffer's last turns. */
async function listSessions(deps: ResumeDeps, listing: Listing, busy: string | null): Promise<CommandView> {
  const sessions = await readSessions(deps.history, listing.refs.slice(0, SHOWN_SESSIONS));
  return {
    lines: [...(busy === null ? [] : [busy]), savedSessionsHeader(listing.refs.length, listing.refs.length - sessions.length), HOW_TO_RESUME],
    table: rowsOf(deps, listing, sessions),
    text: currentSession(listing.buffer ?? []),
  };
}

/** The quotes around a whole choice, typed out of habit, gone. */
const unquoted = (choice: string): string => /^(["'])(.*)\1$/.exec(choice)?.[2].trim() ?? choice;

/** `/resume [show | <words | n | id>]`: the session named loaded in place. Without a choice, the panel over the saved
 *  sessions, or their list where no pick can be offered; `show` is always the list. */
export async function runResume(deps: ResumeDeps, typed = ""): Promise<CommandView> {
  const show = typed.trim() === SHOW;
  const wanted = show ? "" : unquoted(typed.trim());
  const refs = await deps.history.list();
  const buffer = await deps.session.readMessages().then((r) => r.messages, () => null);
  if (refs === null) {
    return wanted ? { text: HISTORY_NOT_MOUNTED_TO_LOAD } : { lines: [HISTORY_NOT_MOUNTED_TO_LIST], text: currentSession(buffer ?? []) };
  }
  if (refs.length === 0) {
    return wanted ? { text: NOTHING_TO_LOAD } : { lines: [NO_SAVED_SESSIONS], text: currentSession(buffer ?? []) };
  }

  const listing: Listing = { refs, buffer, open: await openAmong(deps, refs, buffer) };
  if (wanted) return resumeChosen(deps, listing, wanted);
  if (show) return listSessions(deps, listing, null);
  if (!canPick(deps)) return listSessions(deps, listing, busyLine(deps));
  return pickSession(deps, listing, resumeChoice(limitOf(listing)), await readSessions(deps.history, refs.slice(0, READ_SESSIONS)), false);
}
