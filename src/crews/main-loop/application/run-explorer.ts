// The explorer's one act on the brief a `spawn_agent` call hands it (docs/turn.md, "The explorer"), and its body on a
// slot of explore_parallel (child-act.ts): the answer is the call's result in the turn. One stopped at its cap is
// refused with what happened and what to send instead.

import { EXPLORE_KEY_PREFIX } from "../domain/explore-parallel.ts";
import { EXPLORE_PARALLEL_ACK } from "../domain/prompts.ts";
import { EXPLORER_CHARTER } from "../domain/explorer-charter.ts";
import { EXPLORER_SYSTEM } from "./prompts.ts";
import { runChildAct, runChildBody } from "./child-act.ts";
import type { ChildActDeps, ChildActKind, ChildBodyDeps } from "./child-act.ts";
import {
  EXPLORER_CUT_SHORT, EXPLORER_EMPTY_BRIEF, EXPLORER_SLOT_REFUSAL, explorerBriefTooLong, explorerOutOfIterations, explorerRunning,
} from "./messages.ts";

export type ExplorerDeps = ChildActDeps;

const EXPLORER_KIND: ChildActKind = {
  charter: EXPLORER_CHARTER, system: EXPLORER_SYSTEM, empty: EXPLORER_EMPTY_BRIEF, tooLong: explorerBriefTooLong,
  running: explorerRunning, cutShort: EXPLORER_CUT_SHORT, outOfIterations: explorerOutOfIterations,
};

/** The explorer's report on `input`, the brief; throws on an empty brief, one over MAX_BRIEF_CHARS, or an act that
 *  used its iterations without a report. */
export async function runExplorer(input: unknown, deps: ExplorerDeps): Promise<string> {
  return await runChildAct(input, deps, EXPLORER_KIND);
}

/** The explorer's body (child-act.ts runChildBody): a brief of explore_parallel under EXPLORE_KEY_PREFIX leaves its
 *  outcome in the crew's memory and answers EXPLORE_PARALLEL_ACK; a `spawn_agent` brief gets its report. */
export async function runExplorerChild(input: unknown, deps: ChildBodyDeps): Promise<string> {
  return await runChildBody(input, deps, {
    prefix: EXPLORE_KEY_PREFIX, refusal: EXPLORER_SLOT_REFUSAL, ack: EXPLORE_PARALLEL_ACK,
  }, (brief) => runExplorer(brief, deps));
}
