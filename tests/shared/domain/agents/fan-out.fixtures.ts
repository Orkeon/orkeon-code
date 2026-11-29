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
