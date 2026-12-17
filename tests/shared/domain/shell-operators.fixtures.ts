// The commands shellOperatorIn is tested on.

/** Commands and the operator the shell tool refuses in them. */
export const OPERATORS: ReadonlyArray<[command: string, operator: string | undefined]> = [
  ["bash .orkeon/hooks/pre.sh {tool} {path}", undefined],
  ["echo x >> log", ">>"],
  ["a && b", "&&"],
  ["a; b", ";"],
  ["a | b", "|"],
];
