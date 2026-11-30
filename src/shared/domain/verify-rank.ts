// The ranking of the confirmed claims of verify_claims (ADR 0052): with `verify.rank` on and a decision model on the
// host, the model chooses the confirmed claim the answer rests on most, and the tool's result names it first, as the
// one the turn reads itself. What stays here is the session setting that turns it on. Pure.

/** The setting that turns the ranking on: `on`, anything else is off. */
export const VERIFY_RANK_CONFIG_KEY = "verify.rank";

/** Whether the setting's value turns the ranking on. */
export function verifyRankOn(value: string | null | undefined): boolean {
  return (value ?? "").trim().toLowerCase() === "on";
}
