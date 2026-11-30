// A sub-agent's act run as a background child of the crew (A-3, approach A2 of temp/03 § A). The
// child is an agent of the crew holding the charter's tools; it acts on the prompt and leaves its
// reply in the crew's memory under a key the parent chose. Meanwhile the parent body keeps the run's
// board — the snapshot /tasks reads in the session's state bag — and serves the stop /tasks asks
// for a running one. An act with `waitFor: "children"` would wait as well, but no script runs
// during its wait, so nothing could answer /tasks. The runtime's instance rows name the agent by
// its id, not its name: the child says its instance id (`ctx.instanceId`) under instanceKey first.

import type { ActRequest, ChildRuntime, CrewMemory, Logger, SessionStore } from "../ports.ts";
import { INSTANCE_STATES, SNAPSHOT_HEARTBEAT_MS, parseRequest, requestKey, snapshotKey } from "../../domain/agents/instances.ts";
import type { ChildSettled, InstanceRecord, InstanceState, RunSnapshot } from "../../domain/agents/instances.ts";
import { assignSlots } from "../../domain/agents/fan-out.ts";
import {
  CHILD_ENDED_WITHOUT_REPLY, CHILD_FAILED, STOPPED_BY_TASKS_STOP, instancesNotWritten, startedInBackground, tasksStopLine,
  NO_FAN_OUT_ROOM, fanOutSettled, fanOutTimedOut, waitReturnedAtOnce,
} from "./messages.ts";

type StateBag = Pick<SessionStore, "readState" | "writeState">;

/** How long the parent waits between two looks at its child. */
export const CHILD_POLL_MS = 1000;
/** Pauses in a row that return at once before the wait gives up rather than spin. */
export const MAX_EARLY_WAKES = 3;

/** What the child is handed: what it acts on, how, and where it leaves its reply. */
export interface ChildInput {
  key: string;
  prompt: string;
  request: ActRequest;
}

/** What a child leaves under its key once its act has settled. */
export type ChildOutcome = { ok: true; reply: string } | { ok: false; error: string };

/** The child's input, read back from the string spawnBackground carries; null when it is not one. */
export function parseChildInput(raw: unknown): ChildInput | null {
  let v: any;
  try {
    v = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (v === null || typeof v !== "object" || typeof v.key !== "string" || typeof v.prompt !== "string") return null;
  const request = v.request !== null && typeof v.request === "object" ? (v.request as ActRequest) : {};
  return { key: v.key, prompt: v.prompt, request };
}

/** Where the child leaves its instance id (`a1`…) beside its reply. */
export const instanceKey = (key: string): string => `${key}:instance`;

/** A stored outcome; undefined while the child has left none. */
export function readChildOutcome(raw: unknown): ChildOutcome | undefined {
  const v = raw as Record<string, unknown> | null | undefined;
  if (v === null || typeof v !== "object") return undefined;
  if (v.ok === true && typeof v.reply === "string") return { ok: true, reply: v.reply };
  if (v.ok === false) return { ok: false, error: typeof v.error === "string" ? v.error : CHILD_FAILED };
  return undefined;
}

const firstLine = (error: unknown): string => String((error as Error)?.message ?? error).split("\n")[0];

/**
 * The child's side of the protocol: it says its instance id under instanceKey(key) when it knows it, runs `work`, and
 * leaves the outcome under `key` before it returns: the reply, or the first line of the failure, which it then
 * throws. A failed write of the id is let go (the parent finds the child by its row too); a failed write of the reply
 * is the child's failure. Each write is made only while `live()` says the key still is: a body stopped late, whose
 * parent already settled and forgot the key, leaves nothing behind it. `written` hears what became of the outcome's
 * write once it is decided: "stored", or "retired" when the key was no longer live (a write the memory refused is
 * neither, and is heard as the failure it throws). The caller decides from it, never from `live()` read again after
 * the write: the parent may retire the key once it has read the outcome.
 */
export async function leaveChildOutcome(
  memory: Pick<CrewMemory, "store">, key: string, instanceId: string | undefined, work: () => Promise<string>,
  live: () => boolean = () => true, written: (write: OutcomeWrite) => void = () => undefined,
): Promise<string> {
  const store = async (k: string, value: unknown): Promise<OutcomeWrite> => {
    if (!live()) return "retired";
    await memory.store(k, value);
    return "stored";
  };
  if (instanceId !== undefined) await store(instanceKey(key), instanceId).catch(() => undefined);
  try {
    const reply = await work();
    written(await store(key, { ok: true, reply }));
    return reply;
  } catch (error) {
    const write = await store(key, { ok: false, error: firstLine(error) }).catch(() => undefined);
    if (write !== undefined) written(write);
    throw error;
  }
}

/** What became of the write of a child's outcome (leaveChildOutcome). */
export type OutcomeWrite = "stored" | "retired";

/** The run's board: its children, the snapshot /tasks reads, and the requests it serves. */
export interface ChildBoard {
  /** A key no other child of this run uses. */
  nextKey(): string;
  add(record: InstanceRecord): void;
  records(): readonly InstanceRecord[];
  /** Writes the snapshot when it changed; a failed write is logged once and never fails the run. */
  publish(serving: boolean): Promise<void>;
  /** Reads and clears the pending stop of each running child of this run, and stops it. */
  serve(runtime: Pick<ChildRuntime, "stop">): Promise<void>;
  /** Clears what /tasks left for `id`: a request of an earlier run, or one this run no longer serves. */
  clearRequest(id: string): Promise<void>;
  /** The run has ended: the snapshot says so. */
  close(): Promise<void>;
}

export interface BoardDeps {
  state: StateBag;
  clock: () => Date;
  log: Logger;
}

export function createChildBoard(deps: BoardDeps, run: { crew: string; step: string }): ChildBoard {
  const records: InstanceRecord[] = [];
  const startedAt = deps.clock().toISOString();
  let serial = 0;
  let written = "";
  let writtenAt = 0;
  let warned = false;
  let open = true;
  const now = () => deps.clock().toISOString();

  async function write(serving: boolean): Promise<void> {
    const body: Omit<RunSnapshot, "updatedAt"> = { crew: run.crew, step: run.step, startedAt, serving, open, instances: records };
    const text = JSON.stringify(body);
    const at = deps.clock().getTime();
    // Unchanged, it is written again while the run answers, so /tasks can tell a live run from a dead one.
    if (text === written && !(serving && at - writtenAt >= SNAPSHOT_HEARTBEAT_MS)) return;
    try {
      await deps.state.writeState(snapshotKey(run.crew), JSON.stringify({ ...body, updatedAt: now() }));
      written = text;
      writtenAt = at;
    } catch (error) {
      if (!warned) deps.log.warn(instancesNotWritten(run.crew, firstLine(error)));
      warned = true;
    }
  }

  async function clearRequest(id: string): Promise<void> {
    if (id !== "") await deps.state.writeState(requestKey(run.crew, id), "").catch(() => undefined);
  }

  async function serveOne(runtime: Pick<ChildRuntime, "stop">, record: InstanceRecord): Promise<void> {
    let raw: string | null;
    try {
      raw = await deps.state.readState(requestKey(run.crew, record.id));
    } catch {
      return;
    }
    const request = parseRequest(raw);
    if (request === null) return;
    await clearRequest(record.id);
    // Ids restart at a1 in every run: a stop meant for another run is dropped, never served here.
    if (request.run !== startedAt) return;
    record.stopRequested = runtime.stop(record.id) || undefined;
    deps.log.info(tasksStopLine(run.crew, record.id, record.agent, record.stopRequested));
  }

  return {
    nextKey: () => `${run.crew}:child:${++serial}`,
    add: (record) => {
      records.push(record);
    },
    records: () => records,
    publish: write,
    async serve(runtime) {
      for (const record of records) if (record.id !== "" && record.state === "running") await serveOne(runtime, record);
    },
    clearRequest,
    async close() {
      open = false;
      // A run that started no child leaves the last run's snapshot alone: its instances can still be repaired.
      if (records.length > 0) await write(false);
    },
  };
}

export interface ChildCall {
  /** The crew agent the child runs as. */
  agent: string;
  /** The built-in charter it runs (built-in-charters.ts). */
  charter: string;
  /** What it is asked, in a few words, for /tasks. */
  task: string;
  prompt: string;
  request: ActRequest;
}

export interface ChildDeps {
  runtime: ChildRuntime;
  board: ChildBoard;
  clock: () => Date;
  log: Logger;
}

const asState = (s: string): InstanceState =>
  (INSTANCE_STATES as readonly string[]).includes(s) ? (s as InstanceState) : "failed";

/**
 * The instance id of the child under `key`: the one it said, else the newest running instance no
 * record of the board holds (the parent starts one child at a time, so that is the one it just
 * started; the rows name the agent by its id, not its name, so they cannot be matched by name).
 */
async function childInstanceId(runtime: Pick<ChildRuntime, "instances" | "read">, board: ChildBoard, key: string): Promise<string> {
  const said = await runtime.read(instanceKey(key));
  if (typeof said === "string" && said !== "") return said;
  const held = new Set(board.records().map((r) => r.id));
  const fresh = runtime.instances().filter((i) => i.state === "running" && !held.has(i.id));
  return fresh.length > 0 ? fresh[fresh.length - 1].id : "";
}

/**
 * The act of `call` run by a background child; resolves to its reply, throws when it failed or was
 * stopped (the caller's sub-agent run reads that as a failed model call).
 */
export async function runChildAct(deps: ChildDeps, call: ChildCall): Promise<string> {
  const { runtime, board, clock, log } = deps;
  const key = board.nextKey();
  const input: ChildInput = { key, prompt: call.prompt, request: call.request };
  runtime.spawn(call.agent, JSON.stringify(input));
  const record: InstanceRecord = {
    id: "", agent: call.agent, charter: call.charter, task: call.task,
    state: "running", startedAt: clock().toISOString(), effort: call.request.effort, system: call.request.system ?? "",
    brief: call.prompt,
  };
  const resolveId = async () => {
    if (record.id !== "") return;
    record.id = await childInstanceId(runtime, board, key);
    // A request an earlier run left for this id is not this child's.
    await board.clearRequest(record.id);
  };
  await resolveId();
  board.add(record);
  log.info(startedInBackground(call.agent, record.id || "?", call.task));
  let early = 0;
  try {
    for (;;) {
      await resolveId();
      const outcome = readChildOutcome(await runtime.read(key));
      const row = runtime.instances().find((i) => i.id === record.id);
      const stopped = row?.state === "stopped" || (record.stopRequested === true && outcome?.ok !== true);
      if (stopped && (outcome !== undefined || (row !== undefined && row.state !== "running"))) {
        // A stopped child's act rejects, and its body leaves that failure: the stop is what happened.
        record.state = "stopped";
        record.error = STOPPED_BY_TASKS_STOP;
        break;
      }
      if (outcome !== undefined) {
        record.state = outcome.ok ? "completed" : "failed";
        if (outcome.ok) record.reply = outcome.reply;
        else record.error = outcome.error;
        break;
      }
      if (row !== undefined && row.state !== "running") {
        record.state = asState(row.state);
        record.error = CHILD_ENDED_WITHOUT_REPLY;
        break;
      }
      await board.serve(runtime);
      await board.publish(true);
      const before = clock().getTime();
      await runtime.pause(CHILD_POLL_MS);
      if (clock().getTime() - before < CHILD_POLL_MS / 4) {
        early += 1;
        if (early >= MAX_EARLY_WAKES) {
          record.state = "failed";
          record.error = waitReturnedAtOnce(call.agent, early);
          runtime.stop(record.id);
          break;
        }
      } else {
        early = 0;
      }
    }
  } catch (error) {
    // The wait itself failed (the run was cancelled, the host refused a read): the child goes with it.
    record.state = "failed";
    record.error = firstLine(error);
    runtime.stop(record.id);
    throw error;
  } finally {
    record.endedAt = clock().toISOString();
    await board.clearRequest(record.id);
    await board.publish(false);
  }
  log.info(`${call.agent} ${record.id || "?"} ${record.state}${record.error ? `: ${record.error}` : ""}`);
  if (record.state === "completed" && record.reply !== undefined) return record.reply;
  throw new Error(`${call.agent} ${record.id || "?"} ${record.state}: ${record.error ?? "no reply"}`);
}

/** One child of a fan-out: the kind of agent it is (`explorer`, for its messages), the key of the crew's memory its
 *  outcome goes under, and its input, which carries that key. */
export interface FanOutCall {
  agent: string;
  key: string;
  input: string;
}

/** The instance the runtime registered for the spawn just made: the newest row `before` did not hold; "" when none. */
function spawnedRow(rows: ReadonlyArray<{ id: string }>, before: ReadonlySet<string>): string {
  const fresh = rows.filter((r) => !before.has(r.id));
  return fresh.length > 0 ? fresh[fresh.length - 1].id : "";
}

/**
 * Several children run at once (explore_parallel), on `slots`: crew agents of distinct names built alike, since the
 * runtime runs the instances of one agent one at a time. A call starts on a free slot (assignSlots), at most one child
 * on a slot at once; a call past the free slots waits until a child settles and frees one. Each child is known by the
 * row the runtime registers, running, as the spawn returns (AgentInstanceRegistry.Register runs inside it): a row that
 * ended without an outcome under the child's key settles it as failed, whatever the child's body did before it could
 * write one. A spawn the host refuses settles that call as refused, its slot free for the next; a child that fails
 * settles alone; a spawn that throws once the run is cancelled is the cancel, never a refusal. Past `ceilingMs` of waiting, or after MAX_EARLY_WAKES pauses in a row that return at once, every
 * child still out is stopped and every call still out, started or waiting, settled as failed. A wait that throws (the
 * run was cancelled) stops every child still running and settles every call still out as cancelled: what had settled
 * is kept, unless the run itself was cancelled (`cancelled()`): the children are stopped and the keys forgotten as
 * well, then the error is thrown again so the body that waited stops too. Each key is retired (runtime.retire) when its
 * spawn is refused and once the wait is over, whatever ended it, then forgotten: a body that starts or ends late can
 * neither take it nor write under it. The board of /tasks is not kept: the children are the turn's,
 * which waits for them in one tool call. With no slot (a caller that sized them with orchestratorRoom
 * and found no permit left; the main loop's own never do) every call is refused at once rather than left waiting, its key
 * retired. Resolves in the order of `calls`.
 */
export async function runChildFanOut(
  deps: { runtime: ChildRuntime; clock: () => Date; log: Logger; cancelled?: () => boolean },
  calls: readonly FanOutCall[],
  ceilingMs: number,
  slots: readonly string[],
): Promise<ChildSettled[]> {
  const { runtime, clock, log } = deps;
  if (slots.length === 0) {
    // The keys the caller issued for these calls are retired all the same: none of them may be taken later.
    for (const call of calls) runtime.retire(call.key);
    return calls.map(() => ({ status: "refused", error: NO_FAN_OUT_ROOM }));
  }
  const settled: Array<ChildSettled | undefined> = calls.map(() => undefined);
  const ids: string[] = calls.map(() => "");
  const slotOf: Array<string | undefined> = calls.map(() => undefined);
  const pending = () => calls.flatMap((_, i) => (settled[i] === undefined ? [i] : []));
  const startFree = () => {
    for (;;) {
      const out = pending();
      const waiting = out.filter((i) => slotOf[i] === undefined);
      const busy = new Set(out.flatMap((i) => (slotOf[i] === undefined ? [] : [slotOf[i] as string])));
      const started = assignSlots(waiting, slots, busy);
      if (started.length === 0) return;
      for (const { call: i, slot } of started) {
        slotOf[i] = slot;
        const before = new Set(runtime.instances().map((r) => r.id));
        try {
          runtime.spawn(slot, calls[i].input);
          ids[i] = spawnedRow(runtime.instances(), before);
        } catch (error) {
          // A spawn refused because the run was cancelled (BackgroundAgents.Spawn checks the token first) is the
          // cancel itself: thrown to the wait's catch, which settles every call still out as cancelled.
          if (deps.cancelled?.() === true) throw error;
          settled[i] = { status: "refused", error: firstLine(error) };
          runtime.retire(calls[i].key);
        }
      }
    }
  };
  const stopPending = () => {
    for (const i of pending()) if (ids[i] !== "") runtime.stop(ids[i]);
  };
  const outcomeOf = async (i: number): Promise<ChildSettled | undefined> => {
    const outcome = readChildOutcome(await runtime.read(calls[i].key));
    if (outcome === undefined) return undefined;
    return outcome.ok ? { status: "ok", reply: outcome.reply } : { status: "failed", error: outcome.error };
  };
  const startedAt = clock().getTime();
  let early = 0;
  let failure: unknown;
  try {
    startFree();
    for (;;) {
      for (const i of pending()) {
        if (slotOf[i] === undefined) continue;
        settled[i] = await outcomeOf(i);
        if (settled[i] !== undefined || ids[i] === "") continue;
        const row = runtime.instances().find((r) => r.id === ids[i]);
        if (row !== undefined && row.state === "running") continue;
        // Ended, or gone from the kept rows: the outcome it may have left meanwhile, else none.
        settled[i] = (await outcomeOf(i)) ?? { status: "failed", error: CHILD_ENDED_WITHOUT_REPLY };
      }
      startFree();
      if (pending().length === 0) break;
      if (clock().getTime() - startedAt >= ceilingMs) {
        stopPending();
        for (const i of pending()) settled[i] = { status: "failed", error: fanOutTimedOut(calls[i].agent, Math.round(ceilingMs / 1000)) };
        break;
      }
      const before = clock().getTime();
      await runtime.pause(CHILD_POLL_MS);
      if (clock().getTime() - before >= CHILD_POLL_MS / 4) {
        early = 0;
        continue;
      }
      early += 1;
      if (early >= MAX_EARLY_WAKES) {
        stopPending();
        for (const i of pending()) settled[i] = { status: "failed", error: waitReturnedAtOnce(calls[i].agent, early) };
        break;
      }
    }
  } catch (error) {
    // The wait itself failed (the run was cancelled, the host refused a read): every child still out goes with it.
    stopPending();
    const why = firstLine(error);
    for (const i of pending()) settled[i] = { status: "cancelled", error: why };
    failure = error;
  }
  for (const call of calls) runtime.retire(call.key);
  for (const call of calls) await runtime.delete(call.key).catch(() => undefined);
  if (failure !== undefined && deps.cancelled?.() === true) throw failure;
  const done = settled.map((s) => s ?? { status: "failed" as const, error: CHILD_ENDED_WITHOUT_REPLY });
  log.info(fanOutSettled(done.map((s) => s.status)));
  return done;
}
