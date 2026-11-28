// Checks on the /assistant command source.
import { ok } from "node:assert";

/** The command source holds one turn at a time and queues the lines typed meanwhile, as many as MAX_WAITING_TURNS. */
export function assertQueuesTurns(src: string): void {
  ok(src.includes("maxConcurrent: 1,"), "/assistant does not run one turn at a time");
  ok(src.includes('whenBusy: "queue",'), "/assistant does not keep a line typed while a turn runs");
  ok(src.includes("maxQueued: MAX_WAITING_TURNS,"), "/assistant does not bound the lines kept waiting by MAX_WAITING_TURNS");
}
