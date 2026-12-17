// FakeSessionActivity: the SessionActivity port. Each look takes the next of `looks` (null: at rest), the last one
// staying; an empty script is a conversation at rest.
import type { ConversationWriter, SessionActivity } from "../../../src/shared/application/ports.ts";

export class FakeSessionActivity implements SessionActivity {
  looks: (ConversationWriter | null)[] = [];

  writer(): ConversationWriter | null {
    return (this.looks.length > 1 ? this.looks.shift() : this.looks[0]) ?? null;
  }
}
