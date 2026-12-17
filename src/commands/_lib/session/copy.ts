// /copy: the last assistant message printed in full for the terminal's own copy, and written to a file of the mounted
// /output, where a pipe, a CI job or a log scrape reaches it.
import type { Files, SessionMessages, SessionStore } from "../../../shared/application/ports.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";
import type { CommandLog } from "../dispatch.ts";
import type { CommandView } from "../view.ts";
import { LAST_OUTPUT_HEADER, NO_ASSISTANT_OUTPUT, alsoInFile, copyNotWritten, selectToCopy } from "./messages.ts";

/** The mounted fallback: both launchers give /output read and write. */
export const COPY_FILE_PATH = "/output/copy.txt";

export interface CopyDeps {
  session: Pick<SessionStore, "readMessages">;
  files: Pick<Files, "write">;
  log: Pick<CommandLog, "warn">;
  write(line: string): void;
}

/** `/copy`: the message is printed before the file is written, so a file that cannot be written costs nothing of what
 *  works at an interactive terminal. A buffer that cannot be read holds no output. */
export async function runCopy(deps: CopyDeps): Promise<CommandView> {
  const { messages } = await deps.session.readMessages().catch((): SessionMessages => ({ stored: [], messages: [] }));
  const last = [...messages].reverse().find((m) => m.role === "assistant");
  if (last === undefined) return { text: NO_ASSISTANT_OUTPUT };
  deps.write(LAST_OUTPUT_HEADER);
  deps.write(last.content);
  try {
    await deps.files.write(COPY_FILE_PATH, last.content);
    return { text: selectToCopy(alsoInFile(COPY_FILE_PATH)) };
  } catch (error) {
    deps.log.warn(copyNotWritten(COPY_FILE_PATH, firstLineOf(error)));
    return { text: selectToCopy("") };
  }
}
