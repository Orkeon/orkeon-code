// /resume — the sessions of this project the launcher kept, and the one to bring back. The runtime
// saves the conversation after each turn and when the REPL ends (Persist), outside the project; the
// next start of `orkeon-code` moves it to the project's history and starts fresh, and mounts that
// history read-only on /session-history. `/resume` opens a panel to pick one, or lists them on a
// console without panels; `/resume <words | n | id>` loads the one it names, and asks which when
// several match. The load is in place (Orkeon #227): the session of now is saved to an archive beside
// its own file first (the launcher moves it to the history at the next start), then the chosen file
// replaces the buffer, the state bag, the id and the title. `orkeon-code --resume <id>` (or
// `--continue` for the last one) does the same at start. Lives under commands/_lib/ — the loader's
// SearchPattern is "*.cmd.ts", so this file is never loaded as a command.

import type { Chooser, Clock, Files, SessionMessages, SessionStore, SessionSwitch } from "../../../shared/application/ports.ts";
import { cutAtWord } from "../../../shared/domain/dev/cut-at-word.ts";
import { LOADED_SESSION_STATE_KEY } from "../../../shared/domain/session-keys.ts";
import type { CommandView } from "../view.ts";
import {
  EMPTY_BUFFER, HOW_TO_RESUME, NOTHING_TO_LOAD, NO_SAVED_SESSIONS, NO_SWITCH, RESUME_CHOICE, RESUME_LEFT, bufferTail,
  historyNotMountedToList, historyNotMountedToLoad, loadFailed, noSavedSession, resumeMatches, savedSessionsHeader,
  sessionHeading, sessionLoaded, sessionOption, severalSessions,
} from "./messages.ts";
import { HISTORY_ROOT, READ_SESSIONS, findSessions, readSessions, savedAge, savedNames } from "./saved-sessions.ts";
import type { SavedSession } from "./saved-sessions.ts";

/** The newest sessions listed on a console without panels; the launcher's --resume lists them all. */
export const SHOWN_SESSIONS = 10;
const TAIL_TURNS = 3;
/** The lengths a heading, the request shown after it and a turn shown after a load are cut at. */
const HEADING_CHARS = 70;
const LAST_REQUEST_CHARS = 60;
const TURN_CHARS = 300;

export interface ResumeDeps {
  files: Pick<Files, "read" | "list">;
  session: Pick<SessionStore, "readMessages" | "readState" | "writeState">;
  /** The session saved and loaded in place; absent when the host does not persist the session. */
  switch?: SessionSwitch;
  clock: Clock;
  /** The console's panel, for a pick among several sessions. */
  chooser?: Chooser;
}

export type SessionRow = { n: string; session: string; saved: string; messages: string; id: string };

const countOf = (s: SavedSession): string => (s.messages === null ? "?" : String(s.messages));

/** Load `saved` in place: the session of now archived beside its own file first, then the swap. */
async function loadSaved(deps: ResumeDeps, saved: SavedSession): Promise<CommandView> {
  if (deps.switch === undefined) return { text: NO_SWITCH };
  const heading = cutAtWord(saved.heading, HEADING_CHARS);
  let archive = "";
  try {
    const own = await deps.switch.save();
    const stamp = deps.clock().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    archive = `${own.slice(0, own.lastIndexOf("/") + 1)}${stamp}-archived.json`;
    await deps.switch.save(archive);
    const count = await deps.switch.load(`${HISTORY_ROOT}/${saved.name}`);
    await deps.session.writeState(LOADED_SESSION_STATE_KEY, saved.name).catch(() => undefined);
    return { text: sessionLoaded(heading, count, cutAtWord(saved.lastRequest, TURN_CHARS), cutAtWord(saved.lastAnswer, TURN_CHARS)) };
  } catch (e: any) {
    const reason = String(e?.message ?? e).split("\n")[0];
    return { text: loadFailed(heading, reason, archive) };
  }
}

/** The panel over `sessions`; null on a console without panels, or when the host could not load the one picked. */
function panelOver(deps: ResumeDeps, message: string, sessions: readonly SavedSession[], loadedFrom: string | null): Promise<CommandView> | null {
  const chooser = deps.chooser;
  if (!chooser?.interactive || deps.switch === undefined) return null;
  const ages = sessions.map((s) => savedAge(s.savedAt, deps.clock));
  const ageWidth = Math.max(...ages.map((age) => age.length));
  const countWidth = Math.max(...sessions.map((s) => countOf(s).length));
  const options = sessions.map((s, i) => ({
    value: s.name,
    label: sessionOption(
      ages[i].padEnd(ageWidth), countOf(s).padStart(countWidth),
      sessionHeading(cutAtWord(s.heading, HEADING_CHARS), s.name === loadedFrom),
      s.lastRequest === s.heading ? "" : cutAtWord(s.lastRequest, LAST_REQUEST_CHARS),
    ),
  }));
  return chooser.choose({ message, options }).then((answer) => {
    const picked = sessions.find((s) => s.name === answer?.value);
    return picked ? loadSaved(deps, picked) : { text: RESUME_LEFT };
  });
}

/** One row per session, numbered by its place among `names`, the number `/resume <n>` takes. */
function rowsOf(deps: ResumeDeps, names: readonly string[], sessions: readonly SavedSession[], loadedFrom: string | null): SessionRow[] {
  return sessions.map((s) => ({
    n: String(names.indexOf(s.name) + 1),
    session: sessionHeading(cutAtWord(s.heading, HEADING_CHARS), s.name === loadedFrom),
    saved: savedAge(s.savedAt, deps.clock),
    messages: countOf(s),
    id: s.id,
  }));
}

/** The session `choice` names loaded in place; several are offered in the panel, or listed without one. */
async function resumeChosen(deps: ResumeDeps, names: readonly string[], choice: string, loadedFrom: string | null): Promise<CommandView> {
  const found = await findSessions(deps.files, names, choice);
  if (found.length === 0) return { text: noSavedSession(choice) };
  if (found.length === 1) return loadSaved(deps, found[0]);
  return await panelOver(deps, resumeMatches(choice), found, loadedFrom)
    ?? { lines: [severalSessions(found.length, choice)], table: rowsOf(deps, names, found.slice(0, SHOWN_SESSIONS), loadedFrom), text: HOW_TO_RESUME };
}

/** The current buffer's last turns, under the listing. */
async function currentSession(deps: ResumeDeps): Promise<string> {
  const { messages } = await deps.session.readMessages()
    .catch((): SessionMessages => ({ stored: [], messages: [] }));
  const tail = messages.slice(-TAIL_TURNS)
    .map((m) => `  ${m.role}: ${m.content.slice(0, 200)}${m.content.length > 200 ? "…" : ""}`);
  return messages.length === 0 ? EMPTY_BUFFER : bufferTail(messages.length, tail);
}

/** `/resume [<words | n | id>]`: the session named loaded in place. Without a choice, the panel over the saved sessions,
 *  or on a console without panels their list, newest first, then the current buffer's last turns. */
export async function runResume(deps: ResumeDeps, choice = ""): Promise<CommandView> {
  const wanted = choice.trim();
  const names = await savedNames(deps.files);
  if (names === null) {
    return wanted
      ? { text: historyNotMountedToLoad(HISTORY_ROOT) }
      : { lines: [historyNotMountedToList(HISTORY_ROOT)], text: await currentSession(deps) };
  }
  if (names.length === 0) {
    return wanted ? { text: NOTHING_TO_LOAD } : { lines: [NO_SAVED_SESSIONS], text: await currentSession(deps) };
  }

  const loadedFrom = await deps.session.readState(LOADED_SESSION_STATE_KEY).catch(() => null);
  if (wanted) return resumeChosen(deps, names, wanted, loadedFrom);

  const withPanel = deps.chooser?.interactive && deps.switch !== undefined;
  const sessions = await readSessions(deps.files, names.slice(0, withPanel ? READ_SESSIONS : SHOWN_SESSIONS));
  return await panelOver(deps, RESUME_CHOICE, sessions, loadedFrom) ?? {
    lines: [savedSessionsHeader(names.length, names.length - sessions.length), HOW_TO_RESUME],
    table: rowsOf(deps, names, sessions, loadedFrom),
    text: await currentSession(deps),
  };
}
