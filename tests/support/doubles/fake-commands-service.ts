// FakeCommandsService: the host's `commands` service (CommandsFacade of the CLI typings) holding `instances`, to test
// the adapter that reads them. It launches nothing: a request, a post or a cancel throws.
import type {
  CommandInstanceView, CommandResponse, CommandsFacade,
} from "../../../src/commands/.orkeon/orkeon-cli.d.ts";

export class FakeCommandsService implements CommandsFacade {
  instances: CommandInstanceView[] = [];

  list(): readonly CommandInstanceView[] {
    return this.instances;
  }

  get(ticket: string): CommandInstanceView | undefined {
    return this.instances.find((i) => i.ticket === ticket);
  }

  request(): CommandResponse {
    throw new Error("FakeCommandsService answers no request");
  }

  post(): string {
    throw new Error("FakeCommandsService posts nothing");
  }

  cancel(): boolean {
    throw new Error("FakeCommandsService cancels nothing");
  }
}
