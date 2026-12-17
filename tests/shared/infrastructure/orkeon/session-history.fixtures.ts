// The saved sessions' files as the launcher and /resume leave them, over FakeFiles, and what the adapter lists of them.
import { FakeFiles } from "../../../support/doubles/fake-files.ts";

type Pairs = readonly (readonly [string, string])[];

/** A session file as the runtime saves it (FileSessionBufferService), holding `messages` ([role, content]). */
export const savedFile = (id: string, messages: Pairs, title: string | null = null): string => JSON.stringify({
  SessionId: id, Title: title, State: {}, Messages: messages.map(([Role, Content]) => ({ Role, Content })),
});

/** `files` (path → content) laid out in the history and in the folders of /sessions, each folder listing its names. */
export function filesHolding(files: Readonly<Record<string, string>>): FakeFiles {
  const fake = new FakeFiles();
  fake.listings.set("/session-history", []);
  for (const [path, content] of Object.entries(files)) {
    const at = path.lastIndexOf("/");
    const folder = path.slice(0, at);
    fake.files.set(path, content);
    fake.listings.set(folder, [...fake.listings.get(folder) ?? [], path.slice(at + 1)]);
    const [, root, slug] = folder.split("/");
    if (root === "sessions") fake.folderListings.set("/sessions", [...new Set([...fake.folderListings.get("/sessions") ?? [], slug])]);
  }
  return fake;
}

const SHORT: Pairs = [["user", "fix the parser"], ["assistant", "Done."]];
const LONG: Pairs = [...SHORT, ["user", "add a test"]];

const OLD_A = "/session-history/20261022T080000Z-aaa.json";
const OLD_B = "/session-history/20261023T080000Z-bbb.json";
const ARCHIVE_A = "/sessions/proj-1a2b3c/20261024T095000Z-archived.json";
const ARCHIVE_C = "/sessions/proj-1a2b3c/20261024T094000Z-archived.json";
const LAST = "/sessions/proj-1a2b3c/last.json";

/** The layouts listed, and the [path, id] of each session, in order. */
export const LIST_CASES: readonly { name: string; files: Readonly<Record<string, string>>; listed: [string, string][] }[] = [
  {
    name: "lists the history newest first, other files aside",
    files: { [OLD_A]: savedFile("aaa", SHORT), [OLD_B]: savedFile("bbb", SHORT), "/session-history/notes.json": "{}" },
    listed: [[OLD_B, "bbb"], [OLD_A, "aaa"]],
  },
  {
    name: "lists the sessions left in this REPL under the id they hold, never the session of now",
    files: { [OLD_B]: savedFile("bbb", SHORT), [ARCHIVE_C]: savedFile("c c", SHORT), [LAST]: savedFile("ddd", LONG) },
    listed: [[ARCHIVE_C, "c_c"], [OLD_B, "bbb"]],
  },
  {
    name: "lists of a session resumed then left its archive alone, not the shorter copy of the history",
    files: { [OLD_A]: savedFile("aaa", SHORT), [OLD_B]: savedFile("bbb", SHORT), [ARCHIVE_A]: savedFile("aaa", LONG) },
    listed: [[ARCHIVE_A, "aaa"], [OLD_B, "bbb"]],
  },
  {
    name: "lists the last of two archives of one session",
    files: { [ARCHIVE_C]: savedFile("aaa", SHORT), [ARCHIVE_A]: savedFile("aaa", LONG) },
    listed: [[ARCHIVE_A, "aaa"]],
  },
  {
    name: "keeps an older version the newer does not go on from: the conversation was cleared since",
    files: { [OLD_A]: savedFile("aaa", LONG), [ARCHIVE_A]: savedFile("aaa", [["user", "something else"]]) },
    listed: [[ARCHIVE_A, "aaa"], [OLD_A, "aaa"]],
  },
  {
    name: "keeps both versions when one cannot be read",
    files: { [OLD_A]: "{ not json", [ARCHIVE_A]: savedFile("aaa", LONG) },
    listed: [[ARCHIVE_A, "aaa"], [OLD_A, "aaa"]],
  },
  {
    name: "knows a session whose name ends with a collision suffix by the id it holds",
    files: { [OLD_A]: savedFile("aaa", SHORT), "/session-history/20261023T080000Z-aaa-2.json": savedFile("aaa", LONG) },
    listed: [["/session-history/20261023T080000Z-aaa-2.json", "aaa"]],
  },
  {
    name: "keeps an id that ends with digits whole",
    files: { [OLD_A]: savedFile("aaa", SHORT), "/session-history/20261023T080000Z-aaa-2.json": savedFile("aaa-2", LONG) },
    listed: [["/session-history/20261023T080000Z-aaa-2.json", "aaa-2"], [OLD_A, "aaa"]],
  },
  {
    name: "lists the archive first of two sessions saved in the same second",
    files: { "/session-history/20261024T095000Z-zzz.json": savedFile("zzz", SHORT), [ARCHIVE_A]: savedFile("aaa", SHORT) },
    listed: [[ARCHIVE_A, "aaa"], ["/session-history/20261024T095000Z-zzz.json", "zzz"]],
  },
  { name: "lists nothing in an empty history", files: {}, listed: [] },
];

/** Three versions of one session, none of which holds another. */
export const THREE_VERSIONS = {
  [OLD_A]: savedFile("aaa", LONG), [ARCHIVE_C]: savedFile("aaa", [["user", "c"]]), [ARCHIVE_A]: savedFile("aaa", [["user", "a"]]),
};
export const ONE_ARCHIVE = { [ARCHIVE_A]: savedFile("aaa", LONG) };
export const ONE_SAVED = { [OLD_A]: savedFile("aaa", [["User", "fix"], ["assistant", "Done."]], "Parser work") };
export const ONE_SAVED_REF = { path: OLD_A, id: "aaa", savedAt: new Date("2026-10-22T08:00:00Z") };
