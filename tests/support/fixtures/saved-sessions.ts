// The saved sessions' files as the launcher keeps them, over FakeFiles.
import { HISTORY_ROOT } from "../../../src/commands/_lib/session/saved-sessions.ts";
import { FakeFiles } from "../doubles/fake-files.ts";

/** A session file as the runtime saves it (FileSessionBufferService), holding `messages` ([role, content]). */
export const savedFile = (title: string | null, messages: readonly (readonly [string, string])[]): string => JSON.stringify({
  SessionId: "s", Title: title, State: {}, Messages: messages.map(([Role, Content]) => ({ Role, Content })),
});

/** The history directory holding `entries` (file name → content), listed in the order given, plus `others`. */
export function historyWith(files: FakeFiles, entries: Readonly<Record<string, string>>, others: readonly string[] = []): void {
  files.listings.set(HISTORY_ROOT, [...Object.keys(entries), ...others]);
  for (const [name, content] of Object.entries(entries)) files.files.set(`${HISTORY_ROOT}/${name}`, content);
}

export function filesWith(entries: Readonly<Record<string, string>>): FakeFiles {
  const files = new FakeFiles();
  historyWith(files, entries);
  return files;
}

/** `count` saved sessions, one a minute, the last one the newest; their ids are `id0`, `id1`… */
export function manySessions(count: number): Record<string, string> {
  return Object.fromEntries(Array.from({ length: count }, (_, i) =>
    [`20261010T00${String(i).padStart(2, "0")}00Z-id${i}.json`, savedFile("t", [["user", "m"]])]));
}
