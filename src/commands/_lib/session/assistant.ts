// What /assistant declares to the runtime about its turns: one runs at a time, and a line typed while one runs waits
// for it (the descriptor's `maxConcurrent: 1`, `whenBusy: "queue"`), as many lines as MAX_WAITING_TURNS at most.

/** The lines /assistant keeps waiting while a turn runs (`maxQueued`): a few follow-ups, never a runaway paste. */
export const MAX_WAITING_TURNS = 3;
