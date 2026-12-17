// FakeSessionHistory: the SessionHistory port over `sessions`, listed in the order given (null: no history mounted).
// Every session read lands in `reads`, by its path; `readErrors` makes the read of one path reject.
import type { SavedConversation, SavedSessionRef, SessionHistory } from "../../../src/shared/application/ports.ts";

export interface FakeSavedSession extends SavedConversation { ref: SavedSessionRef }

export class FakeSessionHistory implements SessionHistory {
  sessions: FakeSavedSession[] | null = [];
  reads: string[] = [];
  readErrors = new Map<string, Error>();

  async list(): Promise<SavedSessionRef[] | null> {
    return this.sessions === null ? null : this.sessions.map((s) => s.ref);
  }

  async read(session: SavedSessionRef): Promise<SavedConversation> {
    this.reads.push(session.path);
    const error = this.readErrors.get(session.path);
    if (error) throw error;
    const { title, messages } = this.sessions!.find((s) => s.ref.path === session.path)!;
    return { title, messages };
  }
}
