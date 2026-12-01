// The checks of the language line: what its list of free text leaves out, and the code's conventions kept to a line
// of their own.
import { ok } from "node:assert";

const FREE_LIST = /write every free text of the answer \(([^)]*)\)/;

/** The list of free text `line` names leaves `word` out. */
export function assertNotFree(line: string, word: string): void {
  const m = FREE_LIST.exec(line);
  ok(m !== null, `the line names no list of free text:\n${line}`);
  const free = m[1].split(", ");
  ok(!free.includes(word), `the free text holds ${JSON.stringify(word)}: ${m[1]}`);
}

/** The code's conventions are said by `codeLine`, which holds `marker`, and never by the language line `line`. */
export function assertCodeLineApart(line: string, codeLine: string, marker: string): void {
  ok(codeLine.includes(marker), `the code line lacks ${JSON.stringify(marker)}:\n${codeLine}`);
  ok(!line.includes(marker), `the language line holds ${JSON.stringify(marker)}:\n${line}`);
}
