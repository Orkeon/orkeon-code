// SessionActivity adapter over the host's `commands` service: the running and waiting command instances, told by the
// crew they run. A turn of the main loop, whatever command launched it (/assistant, /summary, /verify, /voice…), and a
// compaction write the conversation; the other crews leave it alone. A line of /assistant that waits for its slot
// (Orkeon #502) has no crew yet: it is known by its command. A turn stopped with Esc Esc is listed as ended at once,
// while its last work may still be ending: the host gives no way to tell, and it does not hold a load back.

import type { SessionActivity } from "../../application/ports.ts";
import type { CommandInstanceView, CommandsFacade, ServiceLocator } from "../../../commands/.orkeon/orkeon-cli.d.ts";

/** The service name; the host registers it for every command. */
const COMMANDS = "commands";
/** `targetAgent` of an instance that runs one of the crews that write the conversation. */
const WRITING_CREWS: readonly string[] = ["crew:main-loop", "crew:session-compact"];
/** The command whose lines wait for a slot. */
const WAITING_COMMAND = "assistant";

const runs = (i: CommandInstanceView): boolean => i.state === "running" && WRITING_CREWS.includes(i.targetAgent);
const waits = (i: CommandInstanceView): boolean => i.state === "queued" && i.name === WAITING_COMMAND;

export function createSessionActivity(services: Pick<ServiceLocator, "get" | "has">): SessionActivity {
  return {
    writer() {
      if (!services.has(COMMANDS)) return null;
      const instances = Array.from(services.get<CommandsFacade>(COMMANDS).list());
      const found = instances.find(runs) ?? instances.find(waits);
      return found === undefined ? null : { command: found.name, ticket: found.ticket, waiting: found.state === "queued" };
    },
  };
}
