// A shell whose commands run in one checkout of the opened folder (ADR 0054): each command is prefixed with a `cd`
// into the checkout's subfolder, relative to the opened folder where the shell starts. The opened folder's own
// checkout gets the shell as it is.
import type { Shell } from "../ports.ts";
import type { CheckoutRoot } from "../../domain/dev/checkouts.ts";
import { shellQuote } from "../../domain/git/close.ts";

/** `cd -- '<sub>' && <command>`. */
export const inSubfolder = (subfolder: string, command: string): string => `cd -- ${shellQuote(subfolder)} && ${command}`;

export function rootedShell<S extends Pick<Shell, "run">>(shell: S, root: CheckoutRoot): Pick<Shell, "run"> {
  if (root.name === "") return shell;
  return { run: (command, options) => shell.run(inSubfolder(root.name, command), options) };
}
