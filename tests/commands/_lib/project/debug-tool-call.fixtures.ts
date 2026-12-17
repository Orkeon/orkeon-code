// The fakes runDebugToolCall is run over: a host with two tools, a clock that moves 5 ms a read.
import { FakeClock } from "../../../support/doubles/fake-clock.ts";
import { FakeToolCatalogue } from "../../../support/doubles/fake-tool-catalogue.ts";

export function debugDeps() {
  const catalogue = new FakeToolCatalogue();
  catalogue.tools.set("glob", { Files: ["a.ts"] });
  catalogue.tools.set("file_read", new Error("file_read failed\nno such file"));
  const clock = new FakeClock();
  clock.tickMs = 5;
  const printed: string[] = [];
  return { catalogue, clock: clock.now, printed, write: (line: string) => void printed.push(line) };
}

/** What is typed, and the closing message when no tool is called. */
export const NOT_CALLED: ReadonlyArray<{ name: string; tokens: readonly string[]; says: string }> = [
  { name: "lists the registered tools without an argument", tokens: [], says: "2 registered tools:\nfile_read, glob\n" },
  { name: "lists the registered tools on list", tokens: ["list"], says: "2 registered tools:\nfile_read, glob\n" },
  { name: "says an unknown tool is not registered", tokens: ["nope"], says: "no registered tool 'nope'" },
  { name: "refuses arguments that are not JSON", tokens: ["glob", "{pattern"], says: "{pattern" },
];
