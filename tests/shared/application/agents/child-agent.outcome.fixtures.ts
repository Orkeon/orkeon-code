// The cases of leaveChildOutcome: what a child's body leaves in the crew's memory, by how its work ends and whether its
// key is still live.

/** One body: its instance id, whether its key is live, its work's reply (or the failure it throws, when `fails`), and
 *  what the crew's memory holds after it, as [key, value] pairs. */
export interface OutcomeCase {
  name: string;
  instanceId: string | undefined;
  live: boolean;
  fails: boolean;
  stored: Array<[string, unknown]>;
  /** What the body hears of the outcome's write. */
  written: string[];
}

export const KEY = "main-loop:explore:7:k3y";
export const REPLY = "the report";
export const FAILURE = "the act failed\nwith a second line";

export const OUTCOME_CASES: readonly OutcomeCase[] = [
  { name: "leaves the reply under its key", instanceId: undefined, live: true, fails: false, stored: [[KEY, { ok: true, reply: REPLY }]], written: ["stored"] },
  {
    name: "leaves its instance id beside the reply",
    instanceId: "a4", live: true, fails: false, stored: [[`${KEY}:instance`, "a4"], [KEY, { ok: true, reply: REPLY }]], written: ["stored"],
  },
  { name: "leaves the first line of a failure under its key", instanceId: undefined, live: true, fails: true, stored: [[KEY, { ok: false, error: "the act failed" }]], written: ["stored"] },
  { name: "leaves no reply under a key no longer live", instanceId: "a4", live: false, fails: false, stored: [], written: ["retired"] },
  { name: "leaves no failure under a key no longer live", instanceId: undefined, live: false, fails: true, stored: [], written: ["retired"] },
];
