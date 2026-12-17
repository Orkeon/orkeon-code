// SessionHistory adapter over the Files port: the one place that knows where the saved sessions are and how the runtime
// writes them. The launcher moves each session into /session-history at the next start, under
// `<stamp>-<id>.json`; the ones /resume left in this REPL are still beside the session's own file, under
// /sessions/<project slug>/, as `<stamp>-archived.json`, their id inside. /sessions holds this project alone, so each of
// its folders is read, whatever slug the runtime gave; `last.json` there is the session of now and is never listed.

import type { Files, SavedConversation, SavedSessionRef, SessionHistory } from "../../application/ports.ts";
import { archivedAt, goesOnFrom, idInName, parseSavedName } from "../../domain/saved-session.ts";
import type { SessionMsg } from "../../domain/types.ts";
import { notASavedSession } from "./messages.ts";
import { asArray, pick } from "./tool-results.ts";

const HISTORY_ROOT = "/session-history";
const SESSIONS_ROOT = "/sessions";
/** The entries listed at most in a folder: directory_read's own ceiling. */
const MAX_LISTED = 2000;
/** An id in a name that may end with the launcher's collision suffix rather than be whole. */
const MAYBE_SUFFIXED = /-\d+$/;

interface SessionFile extends SavedConversation {
  /** The id it holds, as a name holds it; "" when it holds none. */
  id: string;
}
/** The file at a path; null when it cannot be read, or is no saved session. */
type ReadFile = (path: string) => Promise<SessionFile | null>;

/** A name, when the host lists paths. */
const nameOf = (entry: string): string => entry.replace(/\/$/, "").split("/").pop() ?? "";

export function createSessionHistory(files: Pick<Files, "read" | "list" | "folders">): SessionHistory {
  /** The names in a folder; null when it cannot be listed (missing, or not mounted). */
  const namesIn = async (folder: string): Promise<string[] | null> => {
    try {
      return (await files.list(folder, MAX_LISTED)).map(nameOf);
    } catch {
      return null;
    }
  };

  const open = async (path: string): Promise<SessionFile> => {
    const saved: unknown = JSON.parse(await files.read(path));
    const stored = pick(saved, "Messages", "messages");
    if (!Array.isArray(stored)) throw new Error(notASavedSession(path));
    return {
      id: idInName(String(pick(saved, "SessionId", "sessionId") ?? "")),
      title: String(pick(saved, "Title", "title") ?? ""),
      messages: asArray(stored).map(messageOf),
    };
  };

  const kept = async (fileAt: ReadFile): Promise<SavedSessionRef[] | null> => {
    const names = await namesIn(HISTORY_ROOT);
    if (names === null) return null;
    const refs: SavedSessionRef[] = [];
    for (const name of names) {
      const saved = parseSavedName(name);
      if (saved === null) continue;
      const path = `${HISTORY_ROOT}/${name}`;
      const inside = MAYBE_SUFFIXED.test(saved.id) ? (await fileAt(path))?.id : undefined;
      refs.push({ path, savedAt: saved.savedAt, id: inside || saved.id });
    }
    return refs;
  };

  const archived = async (fileAt: ReadFile): Promise<SavedSessionRef[]> => {
    const refs: SavedSessionRef[] = [];
    for (const folder of await files.folders(SESSIONS_ROOT, MAX_LISTED).catch(() => [])) {
      const root = `${SESSIONS_ROOT}/${nameOf(folder)}`;
      for (const name of await namesIn(root) ?? []) {
        const savedAt = archivedAt(name);
        const path = `${root}/${name}`;
        if (savedAt !== null) refs.push({ path, savedAt, id: (await fileAt(path))?.id || name.replace(/\.json$/, "") });
      }
    }
    return refs;
  };

  return {
    async list() {
      // Each file is read once a listing, whatever it is compared with; the next listing reads them again.
      const seen = new Map<string, SessionFile | null>();
      const fileAt: ReadFile = async (path) => {
        if (!seen.has(path)) seen.set(path, await open(path).catch(() => null));
        return seen.get(path) ?? null;
      };
      const history = await kept(fileAt);
      const left = await archived(fileAt);
      if (history === null && left.length === 0) return null;
      // Of two saved in the same second, the archive first: it was written in this REPL.
      const refs = [...left.sort(newestFirst), ...(history ?? []).sort(newestFirst)];
      return withoutOutdated(refs.sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime()), fileAt);
    },
    async read(session) {
      const { title, messages } = await open(session.path);
      return { title, messages };
    },
  };
}

/** `refs`, newest first, without the versions a newer one of the same session goes on from; a file that cannot be read
 *  settles nothing, and both stay. */
async function withoutOutdated(refs: readonly SavedSessionRef[], fileAt: ReadFile): Promise<SavedSessionRef[]> {
  const listed: SavedSessionRef[] = [];
  for (const ref of refs) if (!await isOutdated(ref, listed.filter((other) => other.id === ref.id), fileAt)) listed.push(ref);
  return listed;
}

async function isOutdated(older: SavedSessionRef, newer: readonly SavedSessionRef[], fileAt: ReadFile): Promise<boolean> {
  for (const ref of newer) {
    const [after, before] = [await fileAt(ref.path), await fileAt(older.path)];
    if (after !== null && before !== null && goesOnFrom(after.messages, before.messages)) return true;
  }
  return false;
}

const newestFirst = (a: SavedSessionRef, b: SavedSessionRef): number => (a.path < b.path ? 1 : -1);

const messageOf = (stored: unknown): SessionMsg => ({
  role: String(pick(stored, "Role", "role") ?? "").toLowerCase(),
  content: String(pick(stored, "Content", "content") ?? ""),
});
