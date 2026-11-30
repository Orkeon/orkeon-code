// FakeCrewMemory: the CrewMemory port over a Map; `stored` holds what was kept, by key. With `refusal` set, every
// store throws it and keeps nothing. `onStore`, when set, hears each key once it is kept (a parent acting on a row the
// moment it lands).
import type { CrewMemory } from "../../../src/shared/application/ports.ts";

export class FakeCrewMemory implements CrewMemory {
  stored = new Map<string, unknown>();
  refusal: Error | undefined = undefined;
  onStore: ((key: string) => void) | undefined = undefined;

  async store(key: string, value: unknown): Promise<void> {
    if (this.refusal !== undefined) throw this.refusal;
    this.stored.set(key, value);
    this.onStore?.(key);
  }
}
