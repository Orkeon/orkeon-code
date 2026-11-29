/// <reference path="../../../crews/.orkeon/orkeon.d.ts" />
// The children of a crew run (A-3) over the runtime: `ctx.spawnBackground`, the crew's
// `instances()`/`stop()`, the crew's memory and `ctx.receive({ timeout })` as the pause (it
// rejects with a ReceiveTimeoutError when nothing arrives, which is the whole point here). The
// crew entry builds them from the context its body receives and the crew object it published;
// withChildAct hands the use cases an Llm whose act runs in such a child, the rest unchanged.
// A parallel /dev-batches' batch agent uses none of this: its audit acts inline on its own Llm, no child
// and no board, so /tasks does not list it (dev-batches/crew.ork.ts, L8P-D2).

import type { ActRequest, ChildRuntime, Llm, Logger } from "../../application/ports.ts";
import { createChildBoard, leaveChildOutcome, parseChildInput, runChildAct } from "../../application/agents/child-agent.ts";
import type { BoardDeps, ChildBoard } from "../../application/agents/child-agent.ts";
import { agentLlm } from "./llm.ts";
import type { ToolCallbacks } from "../../application/dev/tool-callbacks.ts";
import { CHILD_INPUT_NOT_A_CALL } from "./messages.ts";

type ChildContext = Pick<AgentContext, "spawnBackground" | "memory" | "receive">;
type ChildCrew = Pick<Crew, "instances" | "stop">;

/** The keys handed out so far: module scope lives as long as the crew this script builds, and so as its memory, so no
 *  key is handed twice to one memory, whatever the runs of its bodies. */
let keys = 0;

/** The keys nextKey handed out and no body took yet: what a body that takes a key from its input (an explorer or a
 *  verifier slot) checks it against, so a key a model wrote into a spawn_agent input is never one the crew issued. */
const issuedKeys = new Set<string>();

/** The keys a body took and the fan-out did not retire yet: the only keys a body may still leave its outcome under. */
const liveKeys = new Set<string>();

/** The part of a key no model can guess from the keys it saw: the counter alone would let it write the next one. */
const unguessable = (): string => Math.random().toString(36).slice(2, 10);

/** Whether `key` is one nextKey handed out in this crew and no body took nor the fan-out retired yet; taking it makes
 *  it live, so a key runs one body: once its slot started, a spawn_agent that copies the key is refused. */
export const takeIssuedKey = (key: string): boolean => {
  if (!issuedKeys.delete(key)) return false;
  liveKeys.add(key);
  return true;
};

/** Whether a body that took `key` may still leave its outcome under it: not once its fan-out retired the key. */
export const liveIssuedKey = (key: string): boolean => liveKeys.has(key);

/** A rejection of `receive` that is its timeout, the expected end of a pause. */
function isTimeout(error: unknown): boolean {
  const e = error as { name?: unknown; message?: unknown; code?: unknown } | null;
  return /timeout/i.test(`${e?.name ?? ""} ${e?.code ?? ""} ${e?.message ?? error}`);
}

/** The runtime's children for this run. */
export function createChildRuntime(ctx: ChildContext, crew: ChildCrew): ChildRuntime {
  return {
    spawn(agent, input) {
      ctx.spawnBackground(agent, input);
    },
    instances: () => [...crew.instances()].map((i) => ({ id: String(i.id), agent: String(i.agent), state: String(i.state) })),
    stop: (id) => id !== "" && crew.stop(id) === true,
    read: (key) => ctx.memory.crew.get(key),
    async delete(key) {
      await ctx.memory.crew.delete(key);
    },
    nextKey: (prefix) => {
      const key = `${prefix}:${++keys}:${unguessable()}`;
      issuedKeys.add(key);
      return key;
    },
    retire: (key) => {
      issuedKeys.delete(key);
      liveKeys.delete(key);
    },
    async pause(ms) {
      try {
        // Nothing sends the parent an event; one that arrives anyway is left unread.
        await ctx.receive({ timeout: ms });
      } catch (error) {
        if (!isTimeout(error)) throw error;
      }
    },
  };
}

/**
 * The body of a child agent: it acts on the call its input carries, under the callbacks of its
 * step, and leaves the outcome in the crew's memory for the parent before it returns. `wrap` dresses the Llm
 * the child acts on: what a request cannot carry from the parent, a callback (the pruning of the act's tool loop).
 */
export function childAgentBody(
  callbacksFor: (ctx: AgentContext) => ToolCallbacks | undefined,
  wrap: (llm: Llm, ctx: AgentContext) => Llm = (llm) => llm,
): (input: unknown, ctx: AgentContext) => Promise<string> {
  return async (input, ctx) => {
    const call = parseChildInput(input);
    if (call === null) throw new Error(CHILD_INPUT_NOT_A_CALL);
    // The parent cannot match the runtime's rows by agent name (they hold the agent's id): it says which instance it is.
    const instanceId = typeof ctx.instanceId === "string" ? ctx.instanceId : undefined;
    return await leaveChildOutcome(ctx.memory.crew, call.key, instanceId,
      () => wrap(agentLlm(ctx, callbacksFor(ctx)), ctx).act(call.prompt, call.request));
  };
}

export interface ChildActSpec {
  /** The crew agent the child runs as, added to the crew by `ctx.spawn(builder())` at its first act. */
  agent: string;
  charter: string;
  task: string;
  builder: () => AgentBuilder;
}

/** `base` with its act run by a background child (approach A2). */
export function withChildAct(
  base: Llm,
  ctx: ChildContext & Pick<AgentContext, "crew" | "spawn">,
  crew: ChildCrew,
  deps: { board: ChildBoard; clock: () => Date; log: Logger; effort?: ActRequest["effort"] },
  spec: ChildActSpec,
): Llm {
  const runtime = createChildRuntime(ctx, crew);
  return {
    ...base,
    act(prompt: string, request: ActRequest) {
      if (!ctx.crew.has(spec.agent)) ctx.spawn(spec.builder());
      return runChildAct(
        { runtime, board: deps.board, clock: deps.clock, log: deps.log },
        {
          agent: spec.agent, charter: spec.charter, task: spec.task, prompt,
          // The crew's effort when the request names none, as the Llm adapter fills it for an inline act.
          request: request.effort === undefined && deps.effort !== undefined ? { ...request, effort: deps.effort } : request,
        },
      );
    },
  };
}

/**
 * A step run whose act goes to a background child (A2), from its board to its close: the board
 * /tasks reads under `run.crew`, and withChildAct over it. The caller closes it once the run ended,
 * whatever the outcome (`finally`), so /tasks no longer shows the run as open.
 */
export function openChildAct(
  base: Llm,
  ctx: ChildContext & Pick<AgentContext, "crew" | "spawn">,
  crew: ChildCrew,
  deps: BoardDeps & { effort?: ActRequest["effort"] },
  run: { crew: string; step: string },
  spec: ChildActSpec,
): { llm: Llm; close: () => Promise<void> } {
  const board = createChildBoard({ state: deps.state, clock: deps.clock, log: deps.log }, run);
  const llm = withChildAct(base, ctx, crew, { board, clock: deps.clock, log: deps.log, effort: deps.effort }, spec);
  return { llm, close: () => board.close() };
}
