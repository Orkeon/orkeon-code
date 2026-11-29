// The slots assignSlots hands to the waiting calls of a fan-out.
import type { SlotAssignment } from "../../../../src/shared/domain/agents/fan-out.ts";

export const SLOTS: readonly string[] = ["explorer-1", "explorer-2", "explorer-3"];

export interface AssignCase {
  name: string;
  waiting: number[];
  busy: string[];
  started: SlotAssignment[];
}

export const ASSIGN_CASES: readonly AssignCase[] = [
  {
    name: "every slot free, fewer calls than slots: each call takes the next slot",
    waiting: [0, 1], busy: [], started: [{ call: 0, slot: "explorer-1" }, { call: 1, slot: "explorer-2" }],
  },
  {
    name: "more calls than slots: the calls past the slots wait",
    waiting: [0, 1, 2, 3, 4], busy: [],
    started: [{ call: 0, slot: "explorer-1" }, { call: 1, slot: "explorer-2" }, { call: 2, slot: "explorer-3" }],
  },
  {
    name: "a busy slot is skipped: the next waiting call takes the slot freed",
    waiting: [3, 4], busy: ["explorer-1", "explorer-3"], started: [{ call: 3, slot: "explorer-2" }],
  },
  { name: "every slot busy: no call starts", waiting: [3], busy: ["explorer-1", "explorer-2", "explorer-3"], started: [] },
  { name: "no call waiting: none starts", waiting: [], busy: [], started: [] },
];

export interface RoomCase {
  name: string;
  active: number;
  concurrency: number;
  slots: number;
  room: number;
}

/** The deadlock rule measured on the pinned runtime: a body that waits on its children holds its permit. */
export const ROOM_CASES: readonly RoomCase[] = [
  { name: "the turn alone waiting at 5 permits: every one of 4 slots", active: 1, concurrency: 5, slots: 4, room: 4 },
  { name: "one more waiting body: one child less", active: 2, concurrency: 5, slots: 4, room: 3 },
  { name: "more permits than slots: the slots bound it", active: 1, concurrency: 9, slots: 4, room: 4 },
  { name: "two waiting bodies at 2 permits: none, the fan-out would wait for ever", active: 2, concurrency: 2, slots: 4, room: 0 },
  { name: "more waiting bodies than permits: none", active: 6, concurrency: 5, slots: 4, room: 0 },
];

export interface SpawnsCase {
  name: string;
  newest: number;
  baseline: number;
  left: number;
}

/** A tree on a budget of 8 spawns. */
export const SPAWNS_CASES: readonly SpawnsCase[] = [
  { name: "nothing spawned since the tree began", newest: 3, baseline: 3, left: 8 },
  { name: "spawns by any agent of the tree count, a grandchild's too", newest: 9, baseline: 3, left: 2 },
  { name: "past the budget: none", newest: 14, baseline: 3, left: 0 },
  { name: "rows older than the baseline only: the whole budget", newest: 1, baseline: 3, left: 8 },
];
