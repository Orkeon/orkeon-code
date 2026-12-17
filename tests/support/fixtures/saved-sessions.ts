// Saved sessions as the SessionHistory port hands them out, over FakeSessionHistory.
import { FakeSessionHistory } from "../doubles/fake-session-history.ts";
import type { FakeSavedSession } from "../doubles/fake-session-history.ts";

/** The session `id`, saved at `at` (ISO), holding `messages` ([role, content]). */
export const savedSession = (id: string, at: string, title: string, messages: readonly (readonly [string, string])[]): FakeSavedSession =>
  ({ ref: { path: `/session-history/${id}.json`, id, savedAt: new Date(at) }, title, messages: messages.map(([role, content]) => ({ role, content })) });

export function historyOf(sessions: readonly FakeSavedSession[]): FakeSessionHistory {
  const history = new FakeSessionHistory();
  history.sessions = [...sessions];
  return history;
}

/** `count` saved sessions titled `t`, newest first, one a minute; their ids are `id1` (the newest), `id2`… */
export const manySessions = (count: number): FakeSavedSession[] => Array.from({ length: count }, (_, i) =>
  savedSession(`id${i + 1}`, new Date(Date.parse("2026-10-24T09:00:00Z") - i * 60_000).toISOString(), "t", [["user", "m"]]));
