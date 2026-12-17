// /debug-tool-call: a registered tool called by its name with JSON arguments, its raw result printed.
import type { Clock, ToolCatalogue } from "../../../shared/application/ports.ts";
import { parseToolCallArgs } from "../args.ts";
import type { CommandView } from "../view.ts";
import { noRegisteredToolSeeList, toolCallFailed, toolCalled, toolCatalogue } from "./messages.ts";

export interface DebugToolCallDeps {
  catalogue: Pick<ToolCatalogue, "names" | "find" | "call">;
  clock: Clock;
  write(line: string): void;
}

/** `/debug-tool-call [list | <tool> [<JSON>]]`, from the command's raw tokens. */
export async function runDebugToolCall(tokens: readonly string[], deps: DebugToolCallDeps): Promise<CommandView> {
  const { catalogue, clock } = deps;
  // No argument: the catalogue. It is the only inspection this surface can offer
  // until the schema crosses the bridge.
  if (tokens.length === 0 || tokens[0] === "list") return { text: toolCatalogue(catalogue.names()) };

  const parsed = parseToolCallArgs([...tokens]);
  if (!parsed.ok) return { text: parsed.reason };

  // Orkeon finds a tool case-insensitively: the call and its header use the registered name.
  const tool = catalogue.find(parsed.tool);
  if (tool === undefined) return { text: noRegisteredToolSeeList(parsed.tool) };

  const started = clock().getTime();
  try {
    const result = await catalogue.call(tool, parsed.args);
    deps.write(toolCalled(tool, JSON.stringify(parsed.args), clock().getTime() - started));
    // JSON.stringify, not a table: a tool result is an arbitrary shape and this
    // command is here to show it is, nesting and casing included.
    deps.write(JSON.stringify(result, null, 2));
    return {};
  } catch (e) {
    // A tool failure is a RESULT here, not a command error: reproducing a failing
    // call is exactly what one debugs with. The message carries the tool's own
    // wording (ToolsNamespaceBinding throws with the tool name and arguments).
    return { text: toolCallFailed(tool, clock().getTime() - started, String((e as Error)?.message ?? e)) };
  }
}
