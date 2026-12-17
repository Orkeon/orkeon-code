// The text the session commands show the user (ADR 0026): /clear, /resume, /tasks, /export, /copy, /rename and /rewind.

// /resume

/** Where the older sessions are left out: how many were looked at; 0 says they all were. */
const amongNewest = (limit: number): string => (limit > 0 ? ` among the ${limit} newest` : "");

/** What the panel asks, over every saved session and over those a search found. */
export const resumeChoice = (limit: number): string => `Resume a session${amongNewest(limit)} (\`/resume <words>\` searches them)`;
export const resumeMatches = (choice: string, limit: number): string => `Resume a session${amongNewest(limit)} matching '${choice}'`;
/** Said when the panel is left without a pick. */
export const RESUME_LEFT = "no session resumed: this one goes on.";

/** A session's line in the panel: `number`, its number of the list, is "" where the panel's own rows say it; `last`, its
 *  last request, is "" when the heading says it already. */
export const sessionOption = (s: { number: string; age: string; count: string; heading: string; last: string }): string =>
  `${s.number ? `#${s.number}  ` : ""}${s.age}  ${s.count} msg  ${s.heading}${s.last ? ` → ${s.last}` : ""}`;
export const sessionHeading = (heading: string, current: boolean): string => (current ? `(this session) ${heading}` : heading);
export const NO_REQUEST = "(no request)";
export const unreadableSession = (reason: string): string => `(unreadable: ${reason})`;

export const JUST_NOW = "just now";
export const minutesAgo = (n: number): string => `${n} min ago`;
export const hoursAgo = (n: number): string => `${n} h ago`;
export const daysAgo = (n: number): string => `${n} day${n === 1 ? "" : "s"} ago`;

/** What the listing says under the table. */
export const HOW_TO_RESUME =
  "`/resume <number, words of the session or id>` brings one back in place of this session, which is archived; " +
  "`orkeon-code --resume <id>` does the same at start, `orkeon-code --continue` brings back the session you quit.";

/** What a host that does not persist the session leaves `/resume <choice>` with. */
export const NO_SWITCH =
  "cannot switch in place: the REPL runs without a persisted session (Orkeon:Cli:Session:Persist off); " +
  "quit (/exit), then start `orkeon-code --resume <id>`.";

export const severalSessions = (count: number, choice: string, limit: number, hidden: number): string =>
  `${count} saved sessions match '${choice}'${amongNewest(limit)}, newest first${hidden > 0 ? ` (${hidden} older not shown: add a word to narrow it)` : ""}.`;
export const alreadyLoaded = (heading: string): string => `"${heading}" is the session open now: nothing changed.`;
/** Said instead of a load while a turn, or a line waiting for its turn, is to write the conversation. */
export const conversationBusy = (command: string, ticket: string, waiting: boolean): string =>
  (waiting ? `a line of /${command} (${ticket}) waits for its turn in this session` : `/${command} (${ticket}) is still running in this session`) +
  ": no session can be resumed until it has ended. /resume again then.";
export const noSavedSession = (choice: string, limit: number): string => `no saved session matches '${choice}'${amongNewest(limit)} (/resume shows them).`;
export const sessionLoaded = (heading: string, count: number, lastRequest: string, lastAnswer: string, kept: boolean): string =>
  `resumed "${heading}" (${count} message(s)): the next turn continues it.` +
  (lastRequest ? `\n  you: ${lastRequest}` : "") +
  (lastAnswer ? `\n  assistant: ${lastAnswer}` : "") +
  (kept ? "\nThe session you left is kept: /resume shows it." : "");
export const loadFailed = (heading: string, reason: string, archive: string): string =>
  `could not resume "${heading}": ${reason}. This session is unchanged${archive ? `; its archive ${archive} stays` : ""}.`;
export const HISTORY_NOT_MOUNTED_TO_LOAD =
  "no saved session to load: the session history is not mounted (start the REPL with orkeon-code).";
export const NOTHING_TO_LOAD = "no saved session to load: this project has none yet.";
export const HISTORY_NOT_MOUNTED_TO_LIST =
  "no saved sessions to list: the session history is not mounted (start the REPL with orkeon-code).";
export const NO_SAVED_SESSIONS = "no saved session for this project yet: the next start of orkeon-code keeps this one.";
export const savedSessionsHeader = (count: number, more: number): string =>
  `${count} saved session(s) of this project, newest first${more > 0 ? ` (${more} more: orkeon-code --resume lists them all)` : ""}.`;
export const EMPTY_BUFFER = "this session's buffer is empty.";
export const bufferTail = (count: number, tail: readonly string[]): string =>
  `this session: ${count} message(s) in the buffer. Last turns:\n${tail.join("\n")}`;

// /tasks

export const TASKS_USAGE =
  "usage: /tasks [list | add <subject> | done <n> | clear | show <id> | stop <id> | send <id> <message> | repair <id> [note]]";

/** What to do with an approval listed: the answers the main prompt takes. */
export const ANSWER_TEXT = "answer it from the main prompt: [y] once / [s] session / [n] no";

export const waitsForApproval = (task: string, tool: string, input: string): string =>
  `${task}: waits for approval of ${tool} · ${input}`;
export const NO_TASKS = "no tasks and no agent instances. usage: /tasks add <subject>";
export const WAITING_FOR_APPROVAL = "waiting for approval:";
export const INSTANCE_VERBS = "/tasks show <id> · stop <id> · send <id> <message> · repair <id> [note]";
export const requestAlreadyWaiting = (ref: string, id: string): string =>
  `${ref}: a request the crew has not read yet is already waiting; /tasks show ${id} once it has`;
export const repairByNewRun = (ref: string, charter: string): string =>
  `${ref} has ended: a new run of ${charter} answers, with the previous report in its brief (not its live context).`;
export const TASKS_ADD_USAGE = "usage: /tasks add <subject>";
export const taskAdded = (n: number, subject: string): string => `task #${n} added: ${subject}`;
export const tasksDoneUsage = (max: number): string => `usage: /tasks done <1-${max}>`;
export const taskDone = (n: number, subject: string): string => `task #${n} done: ${subject}`;
export const tasksCleared = (count: number): string => `task list cleared (${count} removed).`;
export const stopAsked = (ref: string): string =>
  `stop asked for ${ref}: the crew ends it at its next look (about a second); /tasks shows it`;
export const TASKS_SEND_USAGE = "usage: /tasks send <id> <message>";
export const repairWhileRunning = (ref: string, id: string): string =>
  `${ref} is running: a repair is for an ended instance (/tasks stop ${id} first)`;

// /export

export const EMPTY_SESSION_BUFFER = "_(the session buffer is empty)_";
export const exported = (path: string, messages: number, memory: number): string =>
  `exported → ${path} (${messages} message(s), ${memory} memory entr(y/ies), cost included)`;

// /copy

export const LAST_OUTPUT_HEADER = "── last assistant output (full) ──";
export const alsoInFile = (path: string): string => ` It is also in ${path} (mounted volume).`;
export const copyNotWritten = (path: string, reason: string): string => `/copy could not write ${path}: ${reason}`;
export const selectToCopy = (written: string): string =>
  `(select in your terminal to copy — headless REPL has no OS clipboard)${written}`;
export const NO_ASSISTANT_OUTPUT = "no assistant output in the buffer yet.";

// /rename

export const RENAME_USAGE = "usage: /rename <title>";
export const renamed = (title: string): string => "renamed session to: " + title;

// /rewind

export const NOTHING_TO_REWIND = "nothing to rewind — no user turn in the buffer.";
export const rewound = (dropped: number, kept: number): string =>
  `rewound 1 exchange (${dropped} message(s) dropped, ${kept} kept).`;

// /clear

export const conversationCleared = (removed: number): string => `conversation cleared (${removed} messages removed).`;
export const MODE_SETTING = "Permission mode";
export const MODEL_SETTING = "Model";
export const settingKept = (setting: string, value: string): string => `${setting} kept: ${value}.`;
export const settingNotKept = (setting: string, value: string): string =>
  `⚠ ${setting} ${value} could not be written back: the session is on its default.`;
export const settingUnread = (setting: string): string =>
  `⚠ ${setting} could not be read before the reset: the session is on its default.`;

// The approval of a plan

/** The question a plan turn ends on. */
export const PLAN_APPROVAL = "Carry out this plan?";

/** The answers, as the user reads them; plan-approval.ts gives each its value. */
export const APPROVE_ACCEPTING_EDITS = {
  label: "Yes, and accept edits", description: "file edits run without a question, the rest asks",
};
export const APPROVE_ASKING_EACH_EDIT = {
  label: "Yes, and ask before each edit", description: "every edit and every command asks",
};
export const KEEP_PLANNING_ANSWER = {
  label: "No, keep planning", description: "nothing changes; say what the plan should change",
};

export const PLAN_KEPT = "plan kept as it is: nothing changed. Say what it should change, or /plan to leave plan mode.";

export const PLAN_NOT_OFFERED =
  "plan mode: nothing changed. To carry the plan out, leave plan mode (/plan, or /mode acceptEdits) and ask for it.";

export const planApproved = (mode: string): string => `plan approved: carrying it out in '${mode}'.`;

export const planNotCarriedOut = (mode: string): string => `plan not carried out: the session stays in '${mode}'.`;

/** The refusal of a turn of /assistant the host makes while another still runs. The slot of /assistant is held
 *  until a turn has ended, so only a stopped turn (Esc Esc, cancel) reaches it: the runtime frees the slot at once,
 *  and a line launched then finds the stopped turn's work not ended yet. */
export const turnRunning = (ticket: string): string =>
  `the turn stopped (${ticket}) is still ending: this line was not sent. Type it again once that turn has ended.`;

export const planModeNotKept = (mode: string): string =>
  `⚠ the session's mode could not be set to '${mode}': it stays in 'plan'; this turn runs in '${mode}' all the same.`;
