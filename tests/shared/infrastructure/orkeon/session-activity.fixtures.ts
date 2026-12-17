// A FakeCommandsService served under "commands", the instances it holds, and what the adapter says of them.
import type { CommandInstanceView } from "../../../../src/commands/.orkeon/orkeon-cli.d.ts";
import type { ConversationWriter, SessionActivity } from "../../../../src/shared/application/ports.ts";
import { createSessionActivity } from "../../../../src/shared/infrastructure/orkeon/session-activity.ts";
import { FakeCommandsService } from "../../../support/doubles/fake-commands-service.ts";
import { FakeServiceLocator } from "../../../support/doubles/fake-script-host.ts";

export function activityOver(instances: CommandInstanceView[]): SessionActivity {
  const service = new FakeCommandsService();
  service.instances = instances;
  const services = new FakeServiceLocator();
  services.services.set("commands", service);
  return createSessionActivity(services);
}

/** An instance of /`name` in `state`, running the crew `crew` ("" for a line that waits for its slot). */
const instance = (ticket: string, name: string, state: CommandInstanceView["state"], crew: string): CommandInstanceView => ({
  ticket, name, kind: "async", targetAgent: crew === "" ? "" : `crew:${crew}`, intent: crew, correlationId: "c", state,
  onMain: false, dropped: false, startedAt: "2026-10-24T09:59:00Z", elapsedMs: 0, tokens: 0,
});

export const ACTIVITY_CASES: readonly { name: string; instances: CommandInstanceView[]; writer: ConversationWriter | null }[] = [
  { name: "names a running turn", instances: [instance("t1", "assistant", "running", "main-loop")], writer: { command: "assistant", ticket: "t1", waiting: false } },
  { name: "names a main-loop turn another command launched", instances: [instance("t1", "summary", "running", "main-loop")], writer: { command: "summary", ticket: "t1", waiting: false } },
  { name: "names a running compaction", instances: [instance("t4", "compact", "running", "session-compact")], writer: { command: "compact", ticket: "t4", waiting: false } },
  { name: "names a line that waits for its turn", instances: [instance("t2", "assistant", "queued", "")], writer: { command: "assistant", ticket: "t2", waiting: true } },
  {
    name: "names the running turn before the line that waits for it",
    instances: [instance("t2", "assistant", "queued", ""), instance("t1", "assistant", "running", "main-loop")],
    writer: { command: "assistant", ticket: "t1", waiting: false },
  },
  { name: "is at rest once the turn has ended", instances: [instance("t1", "assistant", "done", "main-loop")], writer: null },
  { name: "is at rest beside a crew that leaves the conversation alone", instances: [instance("t1", "review", "running", "code-review")], writer: null },
];
