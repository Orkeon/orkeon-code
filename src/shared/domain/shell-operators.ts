// What the host's shell tool refuses in a command, read before it runs: /hooks refuses to keep a hook it would refuse. Pure.

/** The operators the host's shell tool refuses in a command (ShellCommandTool's forbidden list): a hook is one
 *  program and its arguments. */
const SHELL_OPERATORS: readonly string[] = [";", "&&", "||", "|", "$(", "`", "\n", "\r", "&", "<", ">>", ">"];

/** The first operator of `command` the shell tool would refuse, or undefined. */
export function shellOperatorIn(command: string): string | undefined {
  return SHELL_OPERATORS.find((op) => command.includes(op));
}
