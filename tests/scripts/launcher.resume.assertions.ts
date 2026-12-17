// Checks on what a launcher listed and put back.
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { listed } from "./launcher.resume.fixtures.ts";
import type { Run } from "./launcher.fixtures.ts";

/** The start went through, and the session put back for the runtime is `id`. */
export function assertResumed(r: Run, reloaded: { SessionId: string }, id: string): void {
  strictEqual(r.status, 0, r.stderr);
  strictEqual(reloaded.SessionId, id, r.stderr);
}

/** The launcher stopped with exit 2 before the REPL, having listed the sessions of these numbers and how to name one. */
export function assertAsks(r: Run, numbers: readonly string[]): void {
  strictEqual(r.status, 2, r.stderr);
  deepStrictEqual(listed(r.stderr).map((l) => l.trim().split(" ")[0]), numbers, r.stderr);
  ok(r.stderr.includes("no terminal to choose in: pass --resume <number or id>."), r.stderr);
  strictEqual(r.cwd, "", "the REPL did not start");
}

/** The launcher refused with exit 1, naming `choice`, and the REPL did not start. */
export function assertRefused(r: Run, choice: string): void {
  strictEqual(r.status, 1, r.stderr);
  ok(r.stderr.toLowerCase().includes(`no saved session '${choice}'`), r.stderr);
  strictEqual(r.cwd, "", "the REPL did not start");
}

/** The list holds one session, shown as `label`. */
export function assertLabel(stderr: string, label: string): void {
  deepStrictEqual(listed(stderr).map((l) => l.slice(48)), [label], stderr);
}
