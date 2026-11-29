// The slots of a fan-out (docs/turn.md, "The explorer"). The runtime runs the instances of one crew agent one at a
// time (an agent is a mutex, measured on the pinned runtime: four children of one name take four times one), so the
// children of a fan-out run on slots, agents of distinct names built from one builder, at most one child on a slot at
// once. Pure: the names of the slots, and which waiting calls start on the slots free now.

/** The `count` slots of `agent`: `explorer-1` … `explorer-<count>`. */
export function slotNames(agent: string, count: number): string[] {
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => `${agent}-${i + 1}`);
}

/** One call started on one slot. */
export interface SlotAssignment {
  call: number;
  slot: string;
}

/** The calls that start now: each slot of `slots` no running child holds (`busy`), in order, takes the next of the
 *  `waiting` calls, in their order. A call past the free slots waits for one. */
export function assignSlots(
  waiting: readonly number[], slots: readonly string[], busy: ReadonlySet<string>,
): SlotAssignment[] {
  const free = slots.filter((slot) => !busy.has(slot));
  return free.slice(0, waiting.length).map((slot, i) => ({ call: waiting[i], slot }));
}
