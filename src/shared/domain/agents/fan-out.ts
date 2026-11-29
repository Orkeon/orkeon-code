// The slots of a fan-out (docs/turn.md, "The explorer"). The runtime runs the instances of one crew agent one at a
// time (an agent is a mutex, measured on the pinned runtime: four children of one name take four times one), so the
// children of a fan-out run on slots, agents of distinct names built from one builder, at most one child on a slot at
// once. Pure: the names of the slots, which waiting calls start on the slots free now, the children a fan-out has room
// for (ADR 0048) and the spawns its tree has left.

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

/** The children a fan-out may run at once (ADR 0048): `active` bodies that wait on their children hold a permit each
 *  for the whole wait, the fan-out's own included, so its children share what is left of `concurrency`, never more
 *  than `slots`. 0 when no permit is left for a child: that fan-out would wait for ever, so it starts none. */
export function orchestratorRoom(active: number, concurrency: number, slots: number): number {
  return Math.max(0, Math.min(Math.floor(slots), Math.floor(concurrency) - Math.floor(active)));
}

/** The spawns left to a tree of agents whose `budget` is the tree's: the runtime's spawn budget counts per spawner,
 *  so the tree's is counted here, from the newest instance number of the crew's rows (numbered across the whole tree)
 *  and the one when the tree began (`baseline`). */
export function treeSpawnsLeft(budget: number, newest: number, baseline: number): number {
  return Math.max(0, budget - Math.max(0, newest - baseline));
}
