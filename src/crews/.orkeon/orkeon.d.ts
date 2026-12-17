// Orkeon Scripting DSL v1.0 - TypeScript declarations
// Generated from src/scripting/Orkeon.Scripting/Typings/*.d.ts
// DO NOT EDIT - regenerate with `orkeon typings` (or `dotnet build src/scripting/Orkeon.Scripting` in a clone)
// Orkeon Scripting DSL — Errors module
// Loaded first because other modules reference these types.
//
// Every class below is a real global (GAP-12): `err instanceof ReceiveTimeoutError` holds for
// the error the runtime throws. They used to be declared and never planted, so that check
// compiled and threw a ReferenceError. A host failure with no class here arrives as a plain
// `Error`; every host error, classed or not, carries `clrType` (the .NET exception's type name)
// and `clr` (the exception object itself).

declare global {
    /** What every error the host throws carries, whichever its class. */
    interface HostError extends Error {
        /** The .NET exception type name, e.g. `"ReceiveTimeoutException"`. */
        readonly clrType?: string;
        /** The .NET exception object. */
        readonly clr?: unknown;
    }

    /** Thrown when the runtime cannot satisfy the version declared by a script. */
    class ScriptVersionMismatchError extends Error implements HostError {
        readonly declaredVersion: string;
        readonly supportedVersion: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown when an agent is added to a crew while it belongs to another. */
    class AgentAlreadyInCrewError extends Error implements HostError {
        readonly agentName: string;
        readonly crewName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown by a context call (`ctx.send`, `ctx.receive`, `ctx.delegate`…) from an agent no crew holds. */
    class AgentNotInCrewError extends Error implements HostError {
        readonly agentName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown when an agent — or an agent name — is not a member of the crew addressed. */
    class AgentNotInThisCrewError extends Error implements HostError {
        readonly agentName: string;
        readonly crewName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown by `crew.add` when two agents share the same name. */
    class DuplicateAgentNameError extends Error implements HostError {
        readonly agentName: string;
        readonly crewName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown when an agent runs itself (`crew.runAgent`, `crew.send` to one of its instances) or spawns its own name (`ctx.spawn`), and when `spawn_agent`, `ctx.spawnBackground` or `ctx.delegate` target the caller or an agent that spawned or delegated to it. */
    class RecursiveAgentInvocationError extends Error implements HostError {
        readonly agentName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown when an awaiter on a queue is interrupted via `queue.kick()`. */
    class WaiterKickedError extends Error implements HostError {
        readonly queueName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown when `queue.pop({ timeout })` or `ctx.receive({ timeout })` expires before a value arrives. */
    class ReceiveTimeoutError extends Error implements HostError {
        readonly timeoutMs: number;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /** Thrown when state is mutated outside a `state.with(...)` block. */
    class StateMutationOutsideWithError extends Error implements HostError {
        readonly propertyName: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /**
     * Thrown when an agent's execution budget is exhausted, or when the host's budget
     * (`Orkeon:CostTracking:DefaultCrewBudget`) is spent: `tokens` or `cost`, before the call that
     * would go over it.
     */
    class BudgetExhaustedError extends Error implements HostError {
        readonly dimension: "toolCalls" | "delegationDepth" | "wallTime" | "tokens" | "spawnedAgents" | "cost";
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /**
     * Thrown by `ctx.llm.act` when the agent's `.tools([...])` names a tool the host does not
     * offer — a typo is never run as a loop without that tool. Also thrown by the `tools` option
     * of `act` for a name the agent does not hold. Names match case-insensitively.
     */
    class UnknownToolError extends Error implements HostError {
        /** The agent whose `.tools([...])` names them. */
        readonly agentName: string;
        /** The names no host tool answers to, as written. */
        readonly toolNames: readonly string[];
        /** The tools the host offers, by name. */
        readonly availableTools: readonly string[];
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /**
     * Thrown by `ctx.llm.complete`, `chat`, `extract`, `decide`, `act` and a `stream` iteration
     * when a stage of the host's decision profile blocks the model call (a guard matched a risk,
     * or a fail-closed stage failed). A decision, not a provider failure: a crew can tell the
     * user which stage blocked the request instead of failing the run.
     */
    class DecisionBlockedError extends Error implements HostError {
        /** Always `"DecisionBlocked"`, the provider's error type. */
        readonly errorType: "DecisionBlocked";
        /** The decision profile that blocked the call. */
        readonly profile: string;
        /** The stage that blocked it, e.g. `"guard"`. */
        readonly stage: string;
        /** The risk a guard matched, e.g. `"prompt_injection"`; absent for another stage. */
        readonly risk?: string;
        /** Why the stage blocked the call. */
        readonly reason?: string;
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /**
     * Thrown when the host refuses what the script asked of it (`clrType`
     * `"InvalidScriptException"`): a builder method refusing its argument, a `build()` missing a
     * field, a `stateMachine`/`stateGraph` literal it rejects, `llm.profile` naming a profile the
     * host lacks, an `llm` option out of its domain — synchronous, or the rejection of an awaited
     * `ctx.llm.*` call. A script that tries an optional setting tells it from other failures:
     * `if (!(e instanceof InvalidScriptError)) throw e;`. A value over a domain limit
     * (`"ArgumentException"`) and an out-of-range `ErrorAction.retry` delay
     * (`"OverflowException"`) stay a plain `Error`.
     */
    class InvalidScriptError extends Error implements HostError {
        readonly clrType?: string;
        readonly clr?: unknown;
    }

    /**
     * The code an `onError` handler reads on `err.code` — exactly the codes the runtime's
     * mapper produces (`ErrorCodeMapper`).
     */
    type ErrorCode =
        | "rate_limit"
        | "network"
        | "timeout"
        | "receive_timeout"
        | "state_mutation"
        | "agent_not_in_crew"
        | "validation"
        | "decision_blocked"
        | "unknown";
}

export { };
// Orkeon Scripting DSL — Agent builder
// Declares Agent, AgentBuilder, the onCommand envelope, and the ErrorAction outcomes an onError handler returns.

declare global {
    interface Agent<TIn = unknown, TOut = unknown> {
        readonly name: string;
        readonly id: string;
        readonly role: string;
    }

    /**
     * A method that refuses its argument, and `build()` missing a field, throws an
     * `InvalidScriptError` the script catches (`try … catch`) — a plain `Error`, its `clrType`
     * `"ArgumentException"`, for a role or goal over the domain's length limit.
     */
    interface AgentBuilder<TIn = unknown, TOut = unknown, TState = unknown> {
        name(value: string): this;
        role(value: string): this;
        goal(value: string): this;
        backstory(value: string): this;
        /**
         * The model this agent runs on: `llm.default_`, `llm.model("…")` or `.with(...)` on
         * either. The provider is the host's — an agent cannot pick another one. A model name or
         * a `{ provider, model }` literal is refused: the runtime used to drop it without a word.
         */
        llm(config: LlmConfig): this;
        /**
         * Forces this agent's output format on the providers that support it. Declarative shape.
         * `"text"` keeps the provider default.
         */
        withResponseFormat(type: ResponseFormatType): this;
        /**
         * Constrains this agent's output to a JSON Schema, on the providers whose API validates
         * one server-side. Implies `json_schema`. `strict` defaults to true. Declarative shape.
         */
        withResponseSchema(name: string, schema: JsonSchema | string, strict?: boolean): this;
        allowDelegation(value: boolean): this;
        /**
         * The turns the agent may take on a task. Default 20 — YAML parity `maxIter:`. Must be 1 or more.
         * When they run out, the agent gets one tool-free turn to answer, and the task, still successful,
         * is flagged `endedOnIterationCap`.
         */
        maxIterations(value: number): this;
        /**
         * Turns the provider's thinking on at this effort. A provider whose field knows fewer levels (three, the
         * default, for Ollama's `think`, Gemini, Azure OpenAI and Mistral; `low` to `xhigh` for OpenAI and Grok; `low`,
         * `medium`, `high` and `max` for Z.ai; all five for Anthropic, OpenRouter, DeepSeek, Kimi, Qwen, Together AI,
         * Hugging Face, MiniMax and Mammouth AI) sends the highest it knows below the one asked, and warns. The model's
         * entry in the capability table narrows the levels further (GLM-5.3 takes `low`, `high` and `max` only).
         * Applies to the agent's `ctx.llm` calls too, unless a call sets its own. `"auto"` (#439) leaves the level to
         * System One, picked at each task's start among the host's levels.
         */
        effort(level: AgentEffort): this;
        /**
         * YAML parity `cache:` — asks the provider's prompt cache to keep the system prompt, the
         * tool definitions and the conversation. Only a provider whose cache is explicit (Anthropic) needs it; the others cache
         * by their own rules and say so in their log when a `ttl` cannot be sent. Wins over the `cache` of
         * the `LlmConfig` given to `.llm(...)` and over the host default `Llm:Cache`; an object that marks
         * nothing cacheable (`cache({})`) turns caching off, the host default included. Applies to the
         * agent's `ctx.llm` calls too.
         * Any other key or value throws. Declarative shape.
         */
        cache(options: LlmCacheOptions): this;
        /**
         * YAML parity `maxRpm:` — the model requests this agent may make per minute, each of its
         * turns on the declarative shape: the request of too many waits its turn, it never fails the
         * task. Bounded too by the host's `RateLimiting:AgentRequestsPerMinute`, the stricter winning.
         * Left out, no limit of its own; must be 1 or more. The procedural shape's `ctx.llm` calls are
         * no agent turns: it applies none, and says so.
         */
        maxRpm(value: number): this;
        /** The agent's execution time limit, in whole seconds. */
        maxExecutionTime(seconds: number): this;
        verbose(value?: boolean): this;
        /**
         * YAML parity `working_root:` (RT-06) — the virtual directory the agent's file and shell tools
         * (`file_*`, `node_*`, `edit_batch`, `shell_command`) stay inside, whether `ctx.llm.act(...)`
         * or the body's code (`ctx.tools`, `tools`) calls them: a relative path resolves under it, a
         * path outside it is refused, a command runs there. An absolute VFS path under a mount, with
         * no `..`; one that is not refuses the agent's run when it starts, never at build. A child
         * started by `spawn_agent` or `ctx.spawnBackground` without a root of its own runs under its
         * parent's, and so does each later `crew.send` to it. Left out, the run is unrooted.
         */
        workingRoot(path: string): this;
        /**
         * YAML parity `filesystem:` (#349) — the only virtual paths the agent's tools may touch, each a
         * path or `{ path, access }` with `access` one of `"ro"`, `"rw"`, `"rwnd"` (left out: the
         * mount's own rights). An entry selects and narrows the mount that holds it, never widens it:
         * a path under no mount, or an access the mount does not grant, refuses the agent's run when it
         * starts, never at build. Every other path is refused on every mount, by the file tools,
         * `list_mounts`, the search and RAG tools and `shell_command` alike. A `.workingRoot(...)` must
         * lie inside it. A child started by `spawn_agent` or `ctx.spawnBackground` runs under its
         * parent's scope, which its own can only narrow. Left out, the run's mounts apply.
         */
        filesystem(entries: ReadonlyArray<string | { path: string; access?: "ro" | "rw" | "rwnd" }>): this;
        /**
         * YAML parity `announce_mounts:` (#348) — whether the agent's declarative turns list its
         * virtual paths (its `.filesystem([...])`, else the run's mounts) and its working root in the
         * system prompt, when it has a file-system tool. On by default. A body places that section itself,
         * from `ctx.fileSystem.prompt`, which is `""` when this is off.
         */
        announceMounts(value: boolean): this;
        concurrency(n: number): this;
        /**
         * Declares that the agent only reads (#500). Every `ctx.llm.act` of its runs is held to
         * `permissionMode: "plan"` whatever mode it asks and whatever mode its spawner holds, and the act
         * loop denies a call its tool does not declare a read for, with or without a permission gate; a
         * `ctx.tools.*` call of its body is refused unless the tool declares a read for that call, and
         * the global `tools` refuses such a call while any read-only agent runs. Its run never starts or
         * adds an agent that is not read-only too (`spawn_agent`, `ctx.spawnBackground`,
         * `ctx.delegate`, `ctx.spawn` refuse it). `spawn_agent` of this agent declares a read, so an act
         * in `plan` can spawn it, and the read-only spawns of one model response run together; one agent
         * still runs one instance at a time, so spawns that should overlap name distinct agents. Procedural shape only: a declarative crew (`globalThis.crew = crew`)
         * holding a read-only agent is refused at load.
         */
        readOnly(): this;
        withState<S>(factory: (() => S) | S): AgentBuilder<TIn, TOut, S>;
        /**
         * Registers built-in tool names resolved by `IToolRegistry` at runtime.
         * Mirror of YAML `tools: [...]` on an agent block. Accepts a single name or
         * an array; tool instances belong to `withAutonomousTool`.
         *
         * @example
         * agentBuilder().tools(["file_read", "count_pattern"])
         */
        tools(names: string | readonly string[]): this;
        /**
         * A `toolBuilder()` tool this agent may call: offered to the model by the declarative
         * shape and by `ctx.llm.act` alike, where its `execute` runs in the script. Built-in tools
         * are named with `tools([...])`; anything that is not a built tool is refused.
         */
        withAutonomousTool(tool: Tool<unknown, unknown>): this;
        withAutonomousTools(tools: readonly Tool<unknown, unknown>[]): this;
        body(fn: (input: TIn, ctx: AgentContext<TState>) => Promise<TOut> | TOut): this;
        onError(handler: (err: ErrorContext, ctx: AgentContext<TState>) => Promise<ErrorAction> | ErrorAction): this;
        onAgentStart(hook: (ctx: AgentContext<TState>) => Promise<void> | void): this;
        onAgentStop(hook: (ctx: AgentContext<TState>) => Promise<void> | void): this;
        /**
         * Declare that this agent answers dispatched CLI commands. With one argument the handler
         * answers any intent; with two, the first is the intent it answers. The handler receives
         * the command envelope and returns the response payload (string) or
         * `{ success?, payload, error? }`. This is the seam a `.cmd.ts` command reaches by name.
         */
        onCommand(handler: (env: AgentCommandEnvelope) => AgentCommandReply): this;
        onCommand(intent: string, handler: (env: AgentCommandEnvelope) => AgentCommandReply): this;
        build(): Agent<TIn, TOut>;
    }

    /** Request envelope handed to an `onCommand` handler. */
    interface AgentCommandEnvelope {
        readonly intent: string;
        readonly payload: string;
        readonly from: string;
        readonly correlationId: string;
    }

    /** What an `onCommand` handler may return: a payload string, an object, or a promise of either. */
    type AgentCommandReply =
        | string
        | { success?: boolean; payload?: string; error?: string }
        | Promise<string | { success?: boolean; payload?: string; error?: string }>;

    // LlmConfig is declared once, in llm.d.ts, as what the `llm.*` factories return. A
    // second copy lived here — mutable where the other is readonly, `model` optional where
    // the other requires it — so the two merged into a global interface TypeScript refuses
    // (TS2687 on all six members, TS2717 on `model`). It also documented a shape the runtime
    // discards: JsCrewConfigurationAdapter.ExtractLlmConfig returns null for anything that is
    // not a JsLlmConfig, so a hand-written `{ provider: "openai", model: "x" }` literal was
    // silently ignored while this declaration promised it worked.

    /** What an `onError` handler receives first; the failed attempt's context comes second. */
    interface ErrorContext {
        /** The normalized code of the failure. */
        readonly code: ErrorCode;
        /** The failure's message (the innermost .NET message for a host error). */
        readonly message: string;
        /** The .NET exception behind the failure; a script's own `throw` arrives wrapped in one. */
        readonly exception: unknown;
        /** 1-based number of the attempt that just failed. */
        readonly attempt: number;
        /** The agent whose body failed. */
        readonly agent: { readonly id: string; readonly name: string };
    }

    // ErrorAction was declared here as a union of plain object literals
    // (`{ kind: "retry"; afterMs?: number }` and friends). The runtime accepts no such
    // thing: the run loop's decideAction helper (JsCrew.Run.cs) converts the handler's
    // return value and keeps it only when it is a JsErrorAction instance, i.e. something the
    // global `ErrorAction` factory produced — anything else becomes `fail()`. A handler
    // written against the old declaration therefore compiled, ran, and silently turned every
    // retry into a failed run. What follows is the surface ErrorActionBinding actually registers.

    /**
     * The outcome an `onError` handler returns. Opaque by design: build one with the global
     * {@link ErrorAction} factory below. A plain object is treated as `ErrorAction.fail()`.
     */
    interface ErrorAction {
        readonly kind: "fail" | "retry" | "skip" | "fallback";
    }

    /** The four outcomes an `onError` handler can return. */
    const ErrorAction: {
        /** Give up and fail the run with the original error. */
        fail(): ErrorAction;
        /** Swallow the error and continue with no output for this agent. */
        skip(): ErrorAction;
        /** Swallow the error and use <paramref name="value" /> as the agent's output. */
        fallback(value: unknown): ErrorAction;
        /**
         * Run the body again. `delay` is milliseconds or a duration string ("250ms", "2s");
         * `max` caps the attempts, and reaching it rethrows the original error. A `delay` that is
         * not a finite number throws an `Error` the script catches.
         */
        retry(options?: { delay?: number | string; max?: number }): ErrorAction;
    };

    function agentBuilder<TIn = unknown, TOut = unknown, TState = unknown>(): AgentBuilder<TIn, TOut, TState>;
}

export { };
// Orkeon Scripting DSL — Execution context module
// `ExecutionContext` is the surface every agent body and hook receives.

declare global {
    /**
     * The run's cancellation handle.
     *
     * NOT a DOM `AbortSignal`, which is what this was declared as until 2026-09-07. There
     * is no DOM in the Jint engine: what a script receives is a .NET `CancellationToken`
     * projected through interop, so `aborted`, `addEventListener` and `throwIfAborted` are
     * all `undefined`. The idiomatic `if (ctx.signal.aborted) return;` therefore compiled,
     * ran, and never once fired -- the most expensive shape a wrong declaration can take.
     *
     * The members below are the ones that exist, CLR-cased because that is how interop
     * projects them. Prefer passing the signal along to awaiting on it: `crew.run()` and
     * the `llm` calls observe it for you.
     */
    interface CancellationSignal {
        /** True once cancellation has been requested for this run. */
        readonly IsCancellationRequested: boolean;
        /** False for a signal that can never be cancelled -- nothing will ever request it. */
        readonly CanBeCanceled: boolean;
    }

    interface MemoryHit<T = unknown> {
        readonly id: string;
        readonly score: number;
        readonly value: T;
    }

    interface MemoryScope {
        store(key: string, value: unknown): Promise<void>;
        get<T = unknown>(key: string): Promise<T | undefined>;
        search<T = unknown>(query: string, k?: number): Promise<readonly MemoryHit<T>[]>;
        /** Resolves to whether the key existed. */
        delete(key: string): Promise<boolean>;
    }

    // ctx.llm.pick (#460): System One's profile and thinking-level pick for a script that runs no task.
    /** The profile part of `ctx.llm.pick`: profiles the host declares, cheapest first. */
    interface PickProfileOptions {
        /** Two or more profiles the host declares, each once, none blank nor `"auto"`. Left out: `Orkeon:Decision:Route:Ladder`. */
        readonly ladder?: readonly string[];
        /** The lowest rung the answer may be: a rung of the ladder. A pick under it answers it, reason `"floor"`. */
        readonly floor?: string;
        /** The highest rung the answer may be: a rung of the ladder. A pick above it answers it, reason `"ceiling"`. */
        readonly ceiling?: string;
        /** What stands without a pick: any profile the host declares. Left out: the host's `"default"`. */
        readonly fallback?: string;
    }

    /** The thinking-level part of `ctx.llm.pick`: the levels of `Orkeon:Decision:Effort:Levels` between `min` and `max`. */
    interface PickEffortOptions {
        readonly min?: EffortLevel;
        readonly max?: EffortLevel;
        /** The level that stands without a pick. Left out: `null`, and the profile's own thinking stands. */
        readonly fallback?: EffortLevel;
    }

    /** What `ctx.llm.pick` asks: a profile, a thinking level, or both (one decision call). */
    interface PickOptions {
        readonly profile?: PickProfileOptions;
        readonly effort?: PickEffortOptions;
    }

    /** Why a profile pick answers what it answers. */
    type PickProfileReason = "model" | "low-confidence" | "no-answer" | "circuit-off" | "no-ladder" | "floor" | "ceiling";
    /** Why a thinking-level pick answers what it answers. */
    type PickEffortReason = "model" | "low-confidence" | "no-answer" | "circuit-off" | "single-level";

    /** One answer of `ctx.llm.pick`. */
    interface PickAnswer<TValue, TReason> {
        /** The profile or level to use: the model's pick (held between floor and ceiling), else the fallback. */
        readonly value: TValue;
        readonly reason: TReason;
        /** What the decision model answered, when it answered one of the options; else `null`. */
        readonly picked: string | null;
        /** The probability the answer gave `picked`; else `null`. */
        readonly probability: number | null;
    }

    /** The answer of `ctx.llm.pick`: a key for each part asked, the other absent. */
    interface PickResult {
        readonly profile?: PickAnswer<string, PickProfileReason>;
        readonly effort?: PickAnswer<EffortLevel | null, PickEffortReason>;
    }

    interface LlmFacade {
        /**
         * One prompt, the answer. A call a stage of the host's decision profile blocks rejects
         * with a `DecisionBlockedError`, as `chat`, `extract`, `decide`, `act` and a `stream`
         * iteration do; uncaught, it fails the run. A `llm: { profile }` the host does not offer,
         * or an option it refuses, rejects with an `InvalidScriptError`,
         * as `chat`, `extract` and `decide` do.
         */
        complete(prompt: string, opts?: LlmCallOptions): Promise<string>;
        /** A conversation, the answer. Takes a bare message array or `{ messages: [...] }`. */
        chat(messages: readonly Message[] | MessageList, opts?: LlmCallOptions): Promise<ChatResponse>;
        /**
         * Streams the completion chunk by chunk: `for await (const c of
         * ctx.llm.stream(prompt))`. Takes a PROMPT, not a message array — the
         * message-array form is `chat(...)`. (This signature said
         * `readonly Message[]` while the runtime has always taken a string.)
         *
         * Per-token when the provider exposes a real SSE path; otherwise a single
         * full-text chunk. A `break` releases the underlying read.
         *
         * Chunks are the model's VISIBLE content only. A thinking model's
         * reasoning is COUNTED on the returned object, not yielded — it is not
         * part of the answer, and a caller writing chunks to a file must not
         * find it there.
         *
         * A `llm: { profile }` the host does not offer throws here, at the call, an `Error` the
         * script catches.
         */
        stream(prompt: string, opts?: LlmCallOptions): LlmStream;
        /**
         * Structured JSON matching `schema`. A prompt string, or the forms `chat` takes: a message
         * array or `{ messages: [...] }`, the caller's turns sent in order, so a re-ask can carry the
         * refused answer as an assistant turn:
         *
         * ```ts
         * const again = await ctx.llm.extract<Invoice>({ messages: [
         *     { role: "user", content: prompt },
         *     { role: "assistant", content: refused },
         *     { role: "user", content: "That is not JSON. Answer with the object only." },
         * ] }, schema, { system });
         * ```
         *
         * The JSON instruction rides on `opts.system` when given, else on the last user message (or on
         * the prompt). The schema goes as a `json_schema` constraint when the provider validates one,
         * as `json_object` otherwise; an explicit `responseFormat` wins, `"text"` included.
         */
        extract<T>(prompt: string | readonly Message[] | MessageList, schema: JsonSchema, opts?: ExtractOptions): Promise<T>;
        decide<T extends string>(prompt: string, choices: readonly T[], opts?: LlmCallOptions): Promise<T>;
        /**
         * System One's pick for a script that runs no task (#460): the profile among a ladder and the thinking level
         * among the host's levels that `request` needs, in ONE decision call for both, each held to a probability of
         * 0.6 or its fallback. No call when one rung or one level is left, with the decision circuit off, or in a
         * crew on `decision.mode: "none"` (`"circuit-off"`). Nothing is kept: the answer is a value the script
         * holds. Every refused option rejects with an `InvalidScriptError` naming it, before any call.
         *
         * ```ts
         * const { profile, effort } = await ctx.llm.pick(request, {
         *     profile: { ladder: ["small", "large"], fallback: "small" },
         *     effort: { min: "low", max: "high" },
         * });
         * ```
         */
        pick(request: string, options: PickOptions): Promise<PickResult>;
        /**
         * A deterministic local vector per text, for exercising the API without a model: no provider is
         * called, so `opts` is read by nothing (an unknown `llm.profile` does not throw here).
         */
        embed(text: string | readonly string[], opts?: LlmCallOptions): Promise<readonly number[][]>;
        /**
         * The LLM ⇄ tool-call loop over the agent's tools: `.tools([...])` built-ins and
         * `withAutonomousTool` instances. Rejects with an `UnknownToolError`, before any model
         * call, when `.tools([...])` names a tool the host does not offer.
         */
        act(prompt: string, opts?: ActOptions): Promise<ActResult>;
        /**
         * What the call these options name sends for the effort (#360), judged as that call is: on the
         * agent's provider, model and effort, the options' own `effort` and `llm: { profile, model }`
         * over them. The report `complete` and `extract` cannot carry, since they return the answer
         * alone; `act`, `chat` and `stream` carry it as `reasoning`. `null` when no effort is asked or
         * no provider answers. Places no call. A `llm: { profile }` the host does not offer throws an
         * `Error` the script catches, listing the known profiles (`llm.profiles`).
         */
        reasoning(opts?: LlmCallOptions): LlmReasoning | null;
        /**
         * What the model of the call these options name takes for reasoning (#359), on the provider
         * that call goes to. `null` when no provider answers. Places no call. A `llm: { profile }` the
         * host does not offer throws an `Error` the script catches, listing the known profiles.
         */
        capabilities(opts?: LlmCallOptions): LlmCapabilities | null;
        /** Cancels the in-flight and future llm calls of this context; a running `act()` resolves with `{ interrupted: true }`. Called after the agent's attempt ended (from a topic handler that outlives it), it does nothing. */
        interrupt(): void;
        /** Whether `interrupt()` was requested (or the host cancelled the run). */
        readonly isInterrupted: boolean;
        /**
         * The host's permission gate, read-only. `enabled` is false when the host registered none
         * (`Orkeon:Security:PermissionGate:Enabled` is not `true`): every tool call of `act()` then
         * runs unchecked, and a `permissionMode` passed to it only logs a warning — except in the run
         * of an agent declared `readOnly()`, whose act loop denies a call its tool does not declare a
         * read for, gate or no gate.
         */
        readonly permissionGate: PermissionGateState;
    }

    /** What `ctx.llm.permissionGate` reports. */
    interface PermissionGateState {
        /** Whether a permission gate checks each tool call of `act()`. */
        readonly enabled: boolean;
    }

    /**
     * The per-call options of the `ctx.llm` methods that send a call (`embed`, a local stub, reads
     * none of them). The call runs on the agent's provider, or
     * on the host profile `llm.profile` names; the response format and the model PATCH that
     * provider's configuration for this call only. There is no per-call vendor, temperature or
     * token cap (GAP-12: they were declared here and never read), and no `signal` — the call
     * already observes the context's.
     */
    interface LlmCallOptions {
        responseFormat?: ResponseFormatType;
        /**
         * The per-call LLM. `profile` runs this call on the host profile of that name
         * (`Llm:Profiles:<name>`), by the rule of `llm.profile(name)`: a name the host does not offer
         * throws, listing the known ones; `"default"` is the host's own provider; a decision profile
         * applies its stages to the call. `model` is the per-call model within the call's provider
         * (the profile's when `profile` is set, else the agent's): the provider keeps its
         * credentials and endpoint — `{ profile, model }` is `llm.profile(profile, { model })`. An
         * `LlmConfig` is not accepted here (it throws): its temperature and token cap would not apply.
         */
        llm?: { profile?: string; model?: string; provider?: never };
        /**
         * Turns the provider's thinking on at this effort for the call. `null` means "not set", as
         * absent: a pick's `effort.value` (`EffortLevel | null`) is handed over as it is.
         */
        effort?: EffortLevel | null;
        /**
         * The prompt-cache request of the call, as `agentBuilder().cache(...)` takes it; it wins over the
         * agent's own. `{}` turns caching off for the call.
         */
        cache?: LlmCacheOptions;
    }

    /** The object form of a conversation: `{ messages: [...] }`. */
    interface MessageList {
        readonly messages: readonly Message[];
    }

    interface ExtractOptions extends LlmCallOptions {
        /**
         * System prompt sent as the first message; the JSON instruction is appended to it and the
         * user content is sent untouched. Omitted: the instruction is appended to the prompt (or to
         * the last user message of the messages form).
         */
        system?: string;
    }

    /**
     * What `ctx.llm.stream` returns: the chunk sequence, plus a side-channel for
     * what the chunks cannot carry.
     *
     * Read `usage` and `reasoningChunks` AFTER the loop. They are deliberately
     * properties rather than callbacks: a callback would have to be invoked from
     * the stream's own thread, and the script engine is single-threaded — doing
     * that with several streams in flight corrupts it.
     */
    interface LlmStream extends AsyncIterable<string> {
        /**
         * Terminal token counts, or `null` when the provider reported none —
         * which is NOT the same as a call that used nothing. Orkeon asks for
         * usage (`stream_options.include_usage`); a provider may ignore it.
         * `null` until the stream ends.
         */
        readonly usage: LlmStreamUsage | null;
        /**
         * Reasoning deltas seen so far. Worth reading on a thinking model: while
         * it reasons, the CONTENT stream emits nothing, so a working stream and a
         * dead one look identical. Measured on a nine-minute call whose reasoning
         * was 22 673 of its 32 627 completion tokens — most of the call. The host
         * also logs progress every 200 deltas.
         */
        readonly reasoningChunks: number;
        /** The effort the call asks for and the one the provider sends; `null` when none is asked. Readable at once. */
        readonly reasoning: LlmReasoning | null;
    }

    /** Terminal usage of one streamed call, on `LlmStream.usage`. */
    interface LlmStreamUsage {
        readonly tokensUsed: number;
        /**
         * `null` when the provider reported no usage for the stream — which is not
         * the same as zero. Orkeon asks for it (`stream_options.include_usage`),
         * but a provider may ignore the request.
         */
        readonly promptTokens: number | null;
        readonly completionTokens: number | null;
        readonly cacheHitTokens: number | null;
        readonly model: string;
    }

    interface ActOptions extends LlmCallOptions {
        /** Maximum number of tool-call iterations. Default: 10. `0` or `Infinity` = unlimited. */
        maxIterations?: number;
        /**
         * `"children"`: when the model answers while background children (`ctx.spawnBackground`) are
         * out, wait for their completions and take another turn, until every child has settled or
         * `maxIterations` is reached. The end of the call cancels the children started while it was the
         * innermost act that are still running; a cancelled child posts nothing to a later call.
         */
        waitFor?: "children";
        /**
         * System prompt seeded as the first message of the tool-call conversation.
         * Wins over any `SystemMessage` set in the provider configuration (the
         * conversation-level message has precedence on every provider). Omitted:
         * the conversation starts with the user prompt alone, as before.
         */
        system?: string;
        /**
         * Context seeded as a user message of its own, after `system` and before the prompt: memory,
         * repository state, earlier turns. The prompt stays the last user message, the request the
         * host's decision profile judges (`guard`) and routes on (`route`), so the context cannot
         * dilute its risk. `system` stays the same from one call to the next and keeps its prompt-cache
         * hit while the context changes. Omitted or blank: no message is added.
         */
        context?: string;
        /**
         * Permission mode gating each autonomous tool call (when the host registered a
         * permission gate: `ctx.llm.permissionGate.enabled`). Default: "default" (ask; denied in
         * non-interactive sessions). Without a gate the mode checks nothing, and the call logs one
         * warning saying so. In the run of an agent declared `readOnly()` the act is held to `"plan"`
         * whatever this says, and its loop denies a call that is not a read even without a gate.
         */
        permissionMode?: "default" | "acceptEdits" | "bypassPermissions" | "plan" | "dontAsk";
        /**
         * Called with each streamed content delta of the assistant turns (when the provider
         * supports SSE streaming). Keep it cheap — rendering/logging only.
         */
        onDelta?: (delta: string) => void;
        /**
         * Called with each fragment of a tool call the model is building (when the provider supports
         * SSE streaming): `index` is the call's position in the turn, `id` and `name` come on the
         * fragment that carries them, `argumentsDelta` is a piece of the JSON arguments. Ollama sends
         * a call whole, as one fragment. When the host enforces DLP, the arguments of each call are held
         * until the call ends and arrive in one fragment, redacted. Keep it cheap.
         */
        onToolCallDelta?: (fragment: { index: number; id?: string; name?: string; argumentsDelta: string }) => void;
        /**
         * Called before each tool call, before the permission gate judges it. Answers `"allow"`
         * (hand the call to the gate), `"ask"` (once the mode admits the call, hand it to the
         * approval channel, as a default-mode edit would; a refusal denies), `{ deny: reason }`
         * (block; the gate is not consulted, the model reads `DENIED: <reason>`) or `{ input }` (the
         * input the gate judges, once, then runs with). A callback that throws denies the call with
         * the exception message. Any other return value (nothing, `null`, a
         * non-object `input`, an unknown shape) denies the call; `"ask"` without a registered
         * permission gate denies too. The `act` call never rejects because of a returned value.
         */
        onToolCall?: (call: { name: string; input: unknown }) =>
            "allow" | "ask" | { deny: string } | { input: unknown }
            | Promise<"allow" | "ask" | { deny: string } | { input: unknown }>;
        /**
         * Runs after each tool call, with the call and its result (the tool's JSON parsed, else
         * its text). A returned `{ context }` replaces the line the model is shown for that
         * result; a void return leaves it. Runs on the script's thread. Through the host's
         * invocation pipeline (the REPL, `orkeon run`) a call the guardian or the permission gate
         * refused (an operator's refusal included) is a result too, `DENIED: …`; without it, and for
         * a call `onToolCall` denied, a refused call never reaches this callback.
         */
        onToolResult?: (call: { name: string; input: unknown }, result: unknown) =>
            void | { context: string } | Promise<void | { context: string }>;
        /**
         * Runs before a model turn once the loop's messages pass `contextPressure.thresholdTokens`
         * (estimated as characters / 4) and older tool results remain to judge (#327). It is handed
         * the results of the read tools that ran (never a write, a command or a refused call; the last
         * `contextPressure.keepRecent` messages are never offered, nor a result a verdict already
         * settled) and answers by call id: `"keep"`, `"head"` (the result cut to its first
         * `contextPressure.headChars` characters) or `"drop"` (the result replaced by a line naming
         * the call). A pruned result always leaves a line that says what was removed and that the
         * call can be run again. A call left out keeps its result. A callback that throws, or a
         * return that is not an object, prunes nothing and the loop goes on. Runs on the script's
         * thread. On Anthropic, a pruned result drops the signed thinking of every later message
         * (Claude reasons again without it) and the next call pays a cache write from that result on
         * (#498).
         */
        onContextPressure?: (pressure: ContextPressure) =>
            Record<string, ContextPressureVerdict> | void | Promise<Record<string, ContextPressureVerdict> | void>;
        /** When `onContextPressure` runs, and what `"head"` keeps. */
        contextPressure?: {
            /** Estimated tokens of the loop's messages from which the callback runs. Default 100000. */
            thresholdTokens?: number;
            /** Most recent messages (not turns) whose tool results are never offered. Default 4. */
            keepRecent?: number;
            /** Characters a `"head"` verdict keeps. Default 1000. */
            headChars?: number;
        };
        /**
         * The orchestrator's pruning of older read-tool results, for this loop (#461): before a model
         * turn whose estimated prompt reaches `fillShare` of the call's usable window, the decision
         * model judges each result of a read this call ran, outside the last `keepRecentMessages`
         * messages and of a turn the model has answered since, from its call alone (never its
         * result): kept, cut to its first `headChars` characters, or dropped. A pruned result leaves
         * a line that says how to get it back. `true` takes the host's `Orkeon:Compaction:Prune`
         * numbers; an object overrides them. Without `prune` no decision call is made, whatever
         * `Orkeon:Compaction:Prune:Enabled` says. With the decision circuit off, nothing is asked
         * and the run warns once. Refused next to `onContextPressure` or `contextPressure`. On
         * Anthropic, a pruned result drops the signed thinking of every later message (Claude reasons
         * again without it) and the next call pays a cache write from that result on (#498).
         */
        prune?: boolean | {
            /** The share of the usable window from which results are judged, above 0 and at most 1. The host's setting, 0.4 unless set. */
            fillShare?: number;
            /** The last messages whose results are never offered, 0 or more. The host's setting, 6 unless set. */
            keepRecentMessages?: number;
            /** Characters a cut result keeps, 1 or more. The host's setting, 300 unless set. */
            headChars?: number;
        };
        /**
         * Subset of the agent's tools to offer the model for this call. A name the agent does
         * not hold throws `UnknownToolError` before the model is asked. Omitted: all its tools.
         */
        tools?: string[];
    }

    /** What a verdict of `onContextPressure` does to one tool result. */
    type ContextPressureVerdict = "keep" | "head" | "drop";

    /** What `onContextPressure` is handed. */
    interface ContextPressure {
        /** Estimated tokens of the loop's messages (characters / 4). */
        readonly usedTokens: number;
        /** The `contextPressure.thresholdTokens` the loop passed. */
        readonly thresholdTokens: number;
        /** The share of `usedTokens` held by tool results. */
        readonly usedTokensByKind: { readonly tool: number };
        /** The tool calls whose result may be pruned, oldest first. */
        readonly calls: ReadonlyArray<{
            /** The key to answer with: `call-1`, `call-2`... in call order. */
            readonly id: string;
            readonly name: string;
            readonly input: unknown;
            /** Characters of the result the model is shown. */
            readonly resultChars: number;
            /** Model turns since the call ran. */
            readonly age: number;
        }>;
    }

    /** What `act(...)` resolves to. */
    interface ActResult {
        /** The model's final answer — or a marker when the loop stopped first. */
        readonly output: string;
        /** The turns the loop ran. */
        readonly iterations: number;
        /** Set when `interrupt()` stopped the loop; `output` is then `"(interrupted)"`. */
        readonly interrupted?: true;
        /** Set when `maxIterations` was reached without a final answer. */
        readonly exhausted?: true;
        /**
         * Set when the token budget (`budget({ tokens })`) ran out during the loop: the act then
         * made one last call that may call no tool (the loop's tools stay declared under
         * `ToolMode.None`; a tool call it returns is never run), telling the model its budget was
         * spent, and `output` is that answer, cut short. When that last call fails or answers nothing, the act rejects with
         * `BudgetExhaustedError` instead.
         */
        readonly budgetExhausted?: true;
        /** The effort the loop's turns ask for and the one the provider sends; `null` when none is asked. */
        readonly reasoning: LlmReasoning | null;
        /** What `prune` judged and did over the loop, summed; absent when nothing was judged (#461). */
        readonly pruned?: ActPruned;
    }

    /** What the `prune` option of `act(...)` judged and did over the loop. */
    interface ActPruned {
        /** The results offered to the decision model. */
        readonly offered: number;
        /** The results it answered for. */
        readonly judged: number;
        /** The results kept whole. */
        readonly kept: number;
        /** The results cut to their first characters. */
        readonly cut: number;
        /** The results replaced by a line naming their call. */
        readonly dropped: number;
        /** The tokens freed, at four characters a token. */
        readonly freedTokens: number;
    }

    interface Message {
        readonly role: "system" | "user" | "assistant" | "tool";
        readonly content: string;
        readonly name?: string;
    }

    /** What `chat(...)` resolves to. A tool call is `act(...)`'s business: `chat` offers no tools. */
    interface ChatResponse {
        /** The answer; a provider failure gives the `<undefined-llm:<the provider's error>>` marker, never an empty string, as `complete` does. */
        readonly content: string;
        readonly tokensUsed: number;
        readonly model: string;
        /** The effort the call asks for and the one the provider sends; `null` when none is asked. */
        readonly reasoning: LlmReasoning | null;
    }

    interface JsonSchema {
        readonly type: string;
        readonly [key: string]: unknown;
    }

    interface ExecutionContext {
        readonly llm: LlmFacade;
        readonly memory: { readonly crew: MemoryScope };
        readonly events: EventBroker;
        /**
         * The run's cancellation handle. Pass it on to `crew.run({ signal })` or an
         * `llm` call; that is the whole of its intended use.
         */
        readonly signal: CancellationSignal;
        readonly log: Logger;
        /** A read-only view of the crew this context's agent belongs to. */
        readonly crew: CrewView;
        /**
         * Runs another agent of the crew, by object or by name, exactly as `crew.runAgent` does:
         * under its own context, its semaphore and its `onError` policy. An unknown name throws
         * `AgentNotInThisCrewError`; the calling agent or an agent that spawned or delegated to it (A → B → A),
         * `RecursiveAgentInvocationError`. Another run of the target elsewhere in the crew is waited for.
         * `opts.budget` bounds the run; `opts.charge: "crew"` also charges it to this context's budget.
         */
        delegate<T = unknown>(agent: string | Agent<unknown, T>, input: unknown, opts?: DelegateOptions): Promise<T>;
        /** Queues `message` for an agent of the crew, by object or by name. Synchronous. */
        send(agent: string | Agent, message: unknown): void;
        /** The next message for this agent. `timeout` (ms or "2s") rejects with `ReceiveTimeoutError`. */
        receive<T = unknown>(options?: { timeout?: number | string }): Promise<T>;
        /** Queues `message` for every other agent of the crew. Synchronous. */
        broadcast(message: unknown): void;
    }

    /** `ctx.crew`: the crew as a context sees it — lookups and the crew-wide named lock. */
    interface CrewView {
        readonly name: string;
        findByName(name: string): Agent | undefined;
        findById(id: string): Agent | undefined;
        findByRole(role: string): readonly Agent[];
        has(agent: Agent | string): boolean;
        /** A named lock shared by every agent of the crew. */
        lock<T>(name: string, fn: () => Promise<T>): Promise<T>;
    }

    /**
     * The agent's state, as the body sees it: a read-only view carrying the ONE mutator.
     *
     * Direct assignment is trapped at runtime -- `ctx.state.count = 1` throws
     * `StateMutationOutsideWithException` rather than quietly working -- because
     * `with()` is what serialises mutations against the agent's state mutex.
     */
    type AgentState<TState> = Readonly<TState> & {
        /**
         * Replaces the state with what `mutate` returns, under the state mutex, and
         * resolves to the new state.
         *
         * REPLACES, not merges: the return value becomes the whole state, so carry the
         * fields you are not changing (`prev => ({ ...prev, count: prev.count + 1 })`).
         * `mutate` may be async; concurrent calls queue rather than interleave.
         */
        with(mutate: (prev: Readonly<TState>) => TState | Promise<TState>): Promise<Readonly<TState>>;
    };

    interface AgentContext<TState = unknown> extends ExecutionContext {
        readonly state: AgentState<TState>;
        readonly memory: { readonly agent: MemoryScope; readonly crew: MemoryScope };
        /**
         * The state mutator, reachable when `state` is `undefined` or `null` and therefore has no
         * `with` to call: `ctx.stateWith(prev => …)` is `ctx.state.with(prev => …)`.
         */
        stateWith(mutate: (prev: Readonly<TState>) => TState | Promise<TState>): Promise<Readonly<TState>>;
        lock<T>(name: string, fn: () => Promise<T>): Promise<T>;
        spawn<TIn, TOut>(builder: AgentBuilder<TIn, TOut, unknown>): Agent<TIn, TOut>;
        /**
         * Starts a crew agent as a child in the background and returns its ticket at once. Its
         * completion reaches the next `ctx.llm.act` turn as a user message, `agent <name> completed: <text>`
         * (`agent <name> failed: <reason>` when it fails). A child the runtime cancelled (the end of the act
         * that was the innermost one when it started, or `crew.stop`) posts nothing. At most `crew.concurrency(n)` children run at once.
         * The ticket's `id` counts this context's tickets; the instance id (`crew.instances()`) is the crew's.
         *
         * One agent runs one instance at a time: two children of the same agent run one after the other,
         * so a parallel fan-out needs distinct agents.
         *
         * Each spawn charges this run's own spawn allowance (`spawnedAgents`, default 3 when no budget is
         * named): a fan-out of 4 from one body throws `BudgetExhaustedError` at the 4th spawn unless a
         * `budget({ spawnedAgents })` raises it. A child's allowance is what its spawner had left when it
         * started; a crew `budget({...})` makes the crew run's top-level bodies share one count.
         *
         * Cancellation: the end of the act that was the innermost one when the child started cancels it.
         * A child started outside any act has no owner: it runs on after the body returns, until it finishes
         * or the crew run is cancelled (the run's token reaches every child).
         */
        spawnBackground(agent: string, input: string): { readonly id: number; readonly agent: string };
        /**
         * Resolves once no background child of this context (`spawnBackground`) is running; at once when
         * none is. While it waits, the context hands its crew permit back, so an orchestrator awaiting its
         * own children outside any act never holds a slot they need (two of them under
         * `crew.concurrency(2)` both finish); the permit is taken again before it resolves. The children's
         * completion messages stay in the inbox: the next `ctx.llm.act` reads them. Rejects when the run
         * is cancelled. It never overlaps an act of this context: called while an act runs it rejects, and
         * an act started while it waits throws; await one before the other. Any other wait (polling
         * `crew.instances()`, a timer) keeps the permit.
         */
        waitForChildren(): Promise<void>;
        /** The id (`a1`…) of the agent instance this body runs as (`crew.instances()`); `undefined` outside one. */
        readonly instanceId: string | undefined;
        /**
         * The global `tools`, called as this agent: held to its `.workingRoot(...)` however many agents
         * run beside it. The global `tools` follows the open agents' root while they share one, and
         * refuses a call when they do not: call `ctx.tools` from a body that runs beside others.
         */
        readonly tools: OrkeonTools;
        /**
         * The `## File system` section a declarative turn of this agent holds in its system prompt, for the
         * body to place in the prompt it gives `ctx.llm.act`: nothing is added to that prompt behind its back.
         */
        readonly fileSystem: AgentFileSystem;
    }

    /** `ctx.fileSystem`: the file-system section of an agent body (#378). */
    interface AgentFileSystem {
        /**
         * The section, from its `## File system` heading to its last line, with no line break around it: the
         * agent's `.filesystem([...])` scope, else the host's agent-facing mounts, sorted by virtual path, each
         * with its rights; its working root, else the directory relative paths resolve against; the note on
         * read-write paths. Read from the mounts at each access, so the same mounts give the same text. `""`
         * when no path is visible, when none of the agent's `.tools([...])` and `withAutonomousTool(s)` uses
         * the file system, or when the agent sets `announceMounts(false)`.
         *
         * ```ts
         * const system = `${MY_PROMPT}\n\n${ctx.fileSystem.prompt}`;
         * return (await ctx.llm.act(String(input), { system })).output;
         * ```
         */
        readonly prompt: string;
    }

    /** `ctx.log`: extra arguments are joined to the message by a space, objects as JSON. */
    interface Logger {
        debug(message: string, ...args: unknown[]): void;
        info(message: string, ...args: unknown[]): void;
        warn(message: string, ...args: unknown[]): void;
        error(message: string, ...args: unknown[]): void;
    }
}

export { };
// Orkeon Scripting DSL — Crew builder
// Declares Crew, CrewBuilder, the six process modes, and the result and stream shapes a run produces.

declare global {
    type Process =
        | "sequential"
        | "hierarchical"
        | "parallel"
        | "consensual"
        | "graph"
        | "autonomous";

    interface CrewRunOptions {
        /**
         * A signal obtained from `ctx.signal`. Anything else is ignored: the runner only
         * honours a value that arrives as a .NET CancellationToken.
         */
        signal?: CancellationSignal;
        timeout?: number | string;
        // No `inputs` (GAP-12): it was declared and never read. A procedural script reads the
        // `inputs` global the runner plants from --inputs.
    }

    /**
     * The budget of one delegated run: what `ctx.delegate(agent, input, opts)` takes, and
     * `crew.runAgent` beside its `CrewRunOptions`. Neither key: the run has no budget, as before.
     */
    interface DelegateOptions {
        /**
         * Bounds this run as `crewBuilder().budget(...)` bounds a crew run, with the same keys and
         * values (`wallTime` in seconds, or a duration such as `"5m"`); a spent dimension ends the
         * run with `BudgetExhaustedError`, and a child it spawns (`spawn_agent`, `ctx.spawnBackground`)
         * derives its budget from this one. `spawnedAgents` aside: past it the next spawn alone is
         * refused, not the run. An unknown key, or a count that is not a whole number of
         * 1 or more, is refused when the run opens. A key left out takes the value it has when no
         * budget is named: no wall clock, tool-call, token or `contextTokens` cap, depth 2 and 3 spawns.
         */
        budget?: ExecutionBudget;
        /**
         * `"crew"`: what this run spends (tool calls, tokens, spawns; its wall clock runs with the
         * caller's) counts against the budget of the run it is called from as well, so runs started
         * at once never spend more than the crew's budget; the first budget spent ends the run. A call
         * this run's own budget refuses is not charged; a child it spawns is charged too, allowed no more
         * than what both budgets have left. Without `budget`, the run spends straight from the caller's.
         * Refused when the caller runs under no budget. `ctx.delegate` charges its own context's budget;
         * `crew.runAgent`, the one budget every open agent body runs under, and is refused when bodies
         * under different budgets are open (call `ctx.delegate` from the body instead).
         */
        charge?: "crew";
    }

    /** `crew.runAgent`'s options: `crew.run` and `crew.runStream` ignore `budget` and `charge`, a crew run spends the crew's `budget(...)`. */
    interface RunAgentOptions extends CrewRunOptions, DelegateOptions { }

    /**
     * What `crew.run()` resolves to: exactly what the runtime serves (GAP-27). No `artifacts`:
     * it was declared and always empty, so `result.artifacts.get("x")` compiled and threw.
     */
    interface CrewResult {
        /**
         * The last agent output that was not `null` (a body returning `undefined` gives `null`),
         * as the body returned it — the same value as its `tasks[i].output`, an object staying an
         * object, `false`, `0` and `""` counting; `""` when every output was `null`.
         */
        readonly output: unknown;
        /** One entry per agent run, in the order they ran. */
        readonly tasks: readonly TaskResult[];
    }

    interface TaskResult {
        /** The agent's name. */
        readonly name: string;
        /** What the agent's body returned (`null` for `undefined` or a skipped body). */
        readonly output: unknown;
        /** Wall time of the agent's run, every attempt included. */
        readonly durationMs: number;
    }

    interface Crew {
        readonly name: string;
        /** The members, in the order they joined. */
        readonly agents: readonly Agent<unknown, unknown>[];
        run(opts?: CrewRunOptions): Promise<CrewResult>;
        runAgent<TIn, TOut>(agent: string | Agent<TIn, TOut>, input: TIn, opts?: RunAgentOptions): Promise<TOut>;
        runStream(opts?: CrewRunOptions): AsyncIterable<CrewStreamEvent>;
        add(agent: Agent<unknown, unknown>): void;
        remove(agent: Agent<unknown, unknown> | string): void;
        has(agent: Agent<unknown, unknown> | string): boolean;
        findByName(name: string): Agent<unknown, unknown> | undefined;
        findById(id: string): Agent<unknown, unknown> | undefined;
        findByRole(role: string): readonly Agent<unknown, unknown>[];
        /** The kept agent instances (background tickets and `spawn_agent` calls), oldest first. */
        instances(): { readonly id: string; readonly agent: string; readonly state: "running" | "completed" | "failed" | "stopped" }[];
        /**
         * One more bare act on the instance's agent, seeded with its kept transcript; resolves to the reply
         * text. Refused for an unknown or evicted id, a running instance, a spawn past the budget
         * (`BudgetExhaustedError`, `dimension: "spawnedAgents"`), and a send from a running body of the
         * same agent (`RecursiveAgentInvocationError`, refused before the instance changes state or spends
         * a send).
         */
        send(id: string, message: string): Promise<string>;
        /**
         * Cancels a running instance at once; `false` when none runs under `id`. A background child
         * (`ctx.spawnBackground`) it stops posts nothing to the next act. A `send` to the stopped instance
         * may follow at once: it runs once the stopped run has let go of the agent, and the stopped run's
         * end never changes the new run's state.
         */
        stop(id: string): boolean;
    }

    /**
     * One step of `crew.runStream()`: the procedural shape runs agents, not tasks or a graph,
     * so these are the only two events it emits. `payload` is `{ name }` on start and
     * `{ name, output }` on stop; `at` is epoch milliseconds.
     */
    interface CrewStreamEvent {
        readonly type: "agent.start" | "agent.stop";
        readonly payload: { readonly name: string; readonly output?: unknown };
        readonly at: number;
    }

    /**
     * A method that refuses its argument, and `build()` refusing the crew (two agents of one name:
     * a `DuplicateAgentNameError`), throws an error the script catches (`try … catch`), an
     * `InvalidScriptError` otherwise.
     */
    interface CrewBuilder {
        name(value: string): this;
        /** The crew goal; when omitted, one is synthesized from the name. */
        goal(value: string): this;
        /**
         * `process("graph")` runs the crew on the domain's graph strategy — a
         * retry-and-route topology with a circuit breaker, tuned by `GraphConfig`,
         * not a topology the script draws. To author your own nodes and edges, build a
         * `stateGraph({...})` and call `.run()` on it from an agent `.body()`.
         */
        process(value: Process): this;
        /** A built agent (`agentBuilder()…build()`); a builder callback is refused. */
        withAgent(agent: Agent<unknown, unknown>): this;
        withAgents(agents: readonly Agent<unknown, unknown>[]): this;
        /** A built task (`taskBuilder()…build()`); a builder callback is refused. */
        withTask(task: Task<unknown, unknown>): this;
        withTasks(tasks: readonly Task<unknown, unknown>[]): this;
        /**
         * The crew's manager, one of its agents — YAML `managerAgent:`. `process("hierarchical")`
         * requires one: it assigns each task and reviews its output, on its own `.llm(...)`.
         * `process("consensual")` may have one: it arbitrates the vote when the host's fallback is
         * `ManagerDecision`. Neither runs a task. The four other processes have no manager agent:
         * the crew is refused when it is loaded.
         */
        manager(agent: Agent<unknown, unknown>): this;
        /**
         * The crew's budget. Declarative shape: YAML `budget:`, spent by `process("autonomous")`
         * alone; another process is refused when the run adapts the crew, as YAML and `CrewBuilder`
         * refuse it, and so is a limit that is not 1 or more (zero, a negative or fractional count,
         * an unreadable `wallTime`). A key left out takes its default: no token cap, no wall time,
         * 50 tool calls (tasks handed out), 4 delegations, 10 spawns.
         * Procedural shape: bounds `await crew.run()`, which is refused, before its first agent, for a limit
         * that is not 1 or more (as the `budget` option of `crew.runAgent` is). A key left out takes the value
         * it has when no budget is named: no wall clock, tool-call, token or `contextTokens` cap, depth 2 and
         * 3 spawns.
         */
        budget(opts: ExecutionBudget): this;
        verbose(value?: boolean): this;
        /**
         * YAML parity `memory: true` — the crew remembers: each run stores the result of its tasks
         * and recalls the closest ones before each task, in the host's default memory store, under
         * the crew's name. Off by default. Not `ctx.memory.*`, the scoped key/value stores of a run.
         */
        memory(value?: boolean): this;
        /**
         * YAML parity `planning: true` — before the first task, a planner writes a step-by-step
         * plan for each task, which the task reads in its prompt, in every process. The plan
         * changes neither the order of the tasks nor who runs them. On the host's default LLM
         * profile; skipped, with a warning, on the echo provider. Off by default.
         */
        planning(value?: boolean): this;
        /**
         * YAML parity `maxRpm:` — the model requests the crew may make per minute on the declarative
         * shape, all its agents and its manager together, parallel waves included: the request of too
         * many waits its turn. Left out, no limit of its own; must be 1 or more. The procedural shape
         * applies none, and says so.
         */
        maxRpm(value: number): this;
        /**
         * YAML parity `decision: { mode }` — whether the crew needs System One. `none` never asks it (no decision
         * task, no `system_one_decide`, no decision profile); `optional` runs with it or without it, each decision
         * task declaring a `without` relay; `required` is refused before its first task when the decision circuit
         * is off (`--no-decision`, `Orkeon:Decision:Enabled=false`, no model). Left out, the crew behaves as before.
         * Declarative shape only: the procedural `await crew.run()` neither applies nor warns about the mode.
         */
        decision(spec: { mode: "none" | "optional" | "required" }): this;
        /**
         * The most children (`ctx.spawnBackground`, the `spawn_agent` tool) the crew runs at once.
         * Default 4; must be 1 or more.
         */
        concurrency(n: number): this;
        /** The most agent instances (`crew.instances()`) the crew keeps. Default 32; the oldest ended one goes first. */
        maxInstances(n: number): this;
        onCrewStart(hook: (ctx: ExecutionContext) => Promise<void> | void): this;
        onCrewComplete(hook: (ctx: ExecutionContext, result: CrewResult) => Promise<void> | void): this;
        /** `message` is the displayed message of the failure — the innermost CLR message, or a script error's own. */
        onCrewError(hook: (ctx: ExecutionContext, message: string) => Promise<void> | void): this;
        build(): Crew;
    }

    interface ExecutionBudget {
        readonly toolCalls?: number;
        readonly delegationDepth?: number;
        readonly wallTime?: number | string;
        /**
         * The most tokens the run may spend, as a running sum: the prompt plus the completion of
         * every LLM call. Each call resends its whole context, so the context is counted again on
         * each call, and a turn of n calls pays it about n times: this bounds neither the size of
         * the conversation nor what a provider bills with its cache. When the sum reaches the limit,
         * no further tool runs: `ctx.llm.act` makes one last call that may call no tool (a tool call
         * it returns is never run) and resolves with `budgetExhausted: true`;
         * the error says what it counted, `Token budget exhausted: <sum> tokens sent and received
         * over <n> calls (limit <limit>)`. Measure: the sum of every call's prompt and completion.
         */
        readonly tokens?: number;
        /**
         * The most tokens the run may spend with its context counted once (#224): each call's
         * completion, plus the lesser of the part of its prompt the provider's cache did not serve
         * and what the prompt grew by since the same conversation's previous call (each
         * `ctx.llm.act` is its own conversation, its first call counting its prompt less its cache
         * hit). A turn of n calls on a context of c tokens spends about c plus its completions, not
         * n times c. A call whose provider reports no prompt and completion counts whole, as for `tokens`.
         * Set alone, it leaves `tokens` uncapped; set both, the first spent ends the run. Its end is
         * that of `tokens`: `ctx.llm.act` wraps up with `budgetExhausted: true`, the error's
         * `dimension` is `"tokens"`, and its message starts the same, `Token budget exhausted: <n>
         * context tokens (...) over <n> calls (limit <limit> contextTokens)`. Not for a declarative
         * `process("autonomous")` crew, which counts the tokens of each finished task: refused there.
         */
        readonly contextTokens?: number;
        /**
         * Sub-agents the run may spawn. Spending it never ends an act by itself: the next spawn alone
         * is refused. `spawn_agent` returns a tool error the model reads, and the act goes on with the
         * reports it holds; `ctx.spawnBackground` throws, and `crew.send` rejects with,
         * `BudgetExhaustedError` (`dimension: "spawnedAgents"`), which ends the run only if uncaught.
         * Counted per spawner: without a budget each agent run may spawn 3; with a `crewBuilder().budget(...)`,
         * the crew run's top-level bodies share this count (a `ctx.delegate`/`runAgent` budget is that run's
         * own), and a child's allowance is what its spawner had left.
         */
        readonly spawnedAgents?: number;
    }

    function crewBuilder(): CrewBuilder;
}

export { };
// Orkeon Scripting DSL — Events, queues, topics
// Declares the event broker surface: queues, topics, published events and subscriptions.

declare global {
    interface EventQueueInfo {
        readonly length: number;
        readonly waiters: number;
    }

    interface EventQueue<T = unknown> {
        readonly name: string;
        /** Synchronous: hands the value to the oldest waiter, or queues it. */
        push(value: T): void;
        /** The next value. `timeout` (ms) rejects with `ReceiveTimeoutError`; a `kick()` with `WaiterKickedError`. */
        pop(options?: { timeout?: number }): Promise<T>;
        /** Synchronous: the next value without removing it. */
        peek(): T | undefined;
        /** Synchronous: rejects every waiter with `WaiterKickedError`. */
        kick(): void;
        readonly length: number;
        info(): EventQueueInfo;
    }

    interface PublishedEvent<T = unknown> {
        readonly value: T;
        /** How many handlers have received this event so far. */
        readonly handlerCount: number;
        /** How many handlers this event is delivered to: the topic's subscribers when it was published. */
        readonly maxHandlers: number;
        markHandled(): void;
        stopPropagation(): void;
        lock<R>(name: string, fn: () => Promise<R>): Promise<R>;
    }

    interface Subscription {
        unsubscribe(): void;
    }

    interface EventTopicOptions {
        mode?: "parallel" | "sequential";
    }

    interface EventTopic<T = unknown> {
        readonly name: string;
        readonly mode: "parallel" | "sequential";
        publish(value: T): Promise<void>;
        subscribe(handler: (event: PublishedEvent<T>) => Promise<void> | void): Subscription;
    }

    interface EventBroker {
        queue<T = unknown>(name: string): EventQueue<T>;
        topic<T = unknown>(name: string, opts?: EventTopicOptions): EventTopic<T>;
    }
}

export { };
// Orkeon Scripting DSL - Finite state machine literal
// Declares the stateMachine() literal: states, their per-state transitions, guards and
// entry/exit hooks.
//
// This file was rewritten on 2026-09-07 against StateMachineBinding.cs and JsStateMachine.cs
// because the declaration it replaced described an API the runtime never had: a top-level
// `transitions` ARRAY of `{ from, on, to, action }`, definition-level `onEnter`/`onExit`, a
// `circuitBreaker` option, and a `run(ctx)` method. The binding reads none of those. It reads
// a per-state `transitions` OBJECT keyed by event name, whose values carry `target` (not
// `to`), and hooks named `onEntry`/`onExit` on each state; there is no `run`. A script
// written to the old declaration therefore built a machine with ZERO transitions and failed
// silently -- `send()` returns the current state unchanged when it finds no transition.

declare global {
    /**
     * The single argument handed to a guard and to the onEntry/onExit hooks.
     * Note it carries the state, not the whole machine.
     */
    interface FsmHookContext<TState extends string = string, TPayload = unknown> {
        /**
         * For a guard and for onExit, the state being left; for onEntry, the state entered.
         */
        readonly state: TState;
        /** Whatever `send()` was given as its second argument; `undefined` if it had none. */
        readonly payload: TPayload | undefined;
    }

    interface FsmTransition<TState extends string = string, TPayload = unknown> {
        /**
         * Where this event leads. Validated when the literal is built: a target that is not
         * a key of `states` throws an `InvalidScriptError` the script catches before the
         * machine ever runs.
         */
        target: TState;
        /**
         * Vetoes the transition when it returns false: `send()` then returns the current
         * state unchanged and neither hook fires. A rejected transition is not an error.
         */
        guard?: (ctx: FsmHookContext<TState, TPayload>) => boolean | Promise<boolean>;
    }

    interface FsmState<TState extends string = string, TPayload = unknown> {
        /**
         * Keyed by EVENT NAME -- the string later passed to `send()`. A state with no
         * outgoing transitions declares `{}` (or omits the key), which makes it terminal.
         */
        transitions?: Record<string, FsmTransition<TState, TPayload>>;
        /** Runs after the machine has entered this state. Awaited if it returns a promise. */
        onEntry?: (ctx: FsmHookContext<TState, TPayload>) => void | Promise<void>;
        /** Runs before the machine leaves this state, after the guard has passed. */
        onExit?: (ctx: FsmHookContext<TState, TPayload>) => void | Promise<void>;
    }

    interface FsmDefinition<TState extends string = string, TPayload = unknown> {
        name: string;
        /** Must be a key of `states`; the literal is rejected at build time otherwise. */
        initial: TState;
        states: Record<TState, FsmState<TState, TPayload>>;
    }

    interface StateMachine<TState extends string = string, TPayload = unknown> {
        readonly name: string;
        /** The state the machine is in now. Updated by `send()`. */
        readonly current: TState;
        /**
         * Fires an event and resolves to the state the machine ended up in -- which is the
         * CURRENT state, unchanged, when the event is unknown to it or a guard refused.
         * Compare the result with `current` if you need to know whether it moved.
         */
        send(event: string, payload?: TPayload): Promise<TState>;
    }

    /**
     * Builds a state machine from a literal. Rejects at build time: a missing or non-string
     * `name`/`initial`, a `states` that is not an object, an `initial` that is not declared,
     * a transition without a string `target`, and a `target` naming an undeclared state. The
     * refusal is an `InvalidScriptError` the script catches.
     */
    function stateMachine<TState extends string, TPayload = unknown>(
        def: FsmDefinition<TState, TPayload>,
    ): StateMachine<TState, TPayload>;
}

export { };
// Orkeon Scripting DSL - The globals the runner reads and writes
// Declares `crew`, `inputs` and `result`: the three names a script exchanges with its host.
//
// Added on 2026-09-07. These were undeclared, which is why every declarative crew in the
// repository ends with the cast `(globalThis as any).crew = crew` -- the central mechanism
// of the declarative shape was invisible to the type system. With this file the cast is
// unnecessary: `globalThis.crew = crew` type-checks, and assigning something that is not a
// Crew is now an error at authoring time instead of a message from the runner.

declare global {
    /**
     * The DECLARATIVE handoff. Assign a built crew here INSTEAD of calling `crew.run()`,
     * and the runner drives it: tasks, `process` and the manager are honoured, and
     * `orkeon run --validate` can check the definition without executing anything.
     *
     * The two shapes are exclusive, and the runner picks by looking for this assignment in
     * the source. A script that assigns it never runs agent `.body()` functions; a script
     * that awaits `crew.run()` instead never honours `withTask`. Do not do both.
     */
    var crew: Crew | undefined;

    /**
     * What `--inputs` / `--inputs-file` parsed, planted before the script is evaluated.
     * `undefined` when the run passed neither. Only the procedural shape sees it: the
     * declarative handoff goes through the shared runner, which does not plant inputs.
     */
    var inputs: Record<string, unknown> | undefined;

    /**
     * What the runner reports as the run's result. Optional: the value of the last
     * expression is used when a script never assigns it. Whatever goes here is serialised
     * to JSON: a `CrewResult` goes whole (`output` and `tasks`), a plain projection only
     * what it names.
     */
    var result: unknown;
}

export { };
// Orkeon Scripting DSL - State graph literal (LangGraph-style)
// Declares the stateGraph() literal: nodes, the edge map, the START/END markers and the
// circuit-breaker budget.
//
// Rewritten on 2026-09-07 against StateGraphBinding.cs and JsStateGraph.cs. The declaration
// it replaces was wrong on four counts: `edges` was an ARRAY of `{ from, to, opts }` where
// the runtime wants an OBJECT keyed by source node; the budget was called `circuitBreaker`
// with failure-window fields where the runtime reads `graphConfig` with transition-count
// fields; `START`/`END` were `unique symbol` where the runtime plants plain strings; and
// `run`/`runStream` took a `CrewRunOptions` they never accepted. The array form fails loudly
// (its keys are indices, so no edge from START is found) rather than silently -- unlike the
// FSM declaration next door, which is why this one had not been noticed either.

declare global {
    /**
     * The entry pseudo-node. A plain string at runtime (`"__START__"`), not a symbol, so it
     * works as a computed key: `edges: { [START]: "first-node" }`.
     */
    const START: "__START__";
    /** The exit pseudo-node, `"__END__"`. Used as an edge TARGET; never declare it in `nodes`. */
    const END: "__END__";

    /** A node id, or one of the two markers. */
    type GraphNode = string;

    /**
     * Where an edge leads: a node id, `END`, or a function computing one from the state
     * that the node just returned. A conditional edge is resolved on every traversal, so
     * it is also how a cycle is expressed.
     */
    type GraphEdge<TState> = GraphNode | ((state: TState) => GraphNode);

    /**
     * The traversal budget. Every bound is enforced per `run()`, and exceeding one throws.
     * A preset sets all four at once; an explicit field written alongside it wins.
     */
    interface GraphConfig {
        /** Strict = 50/3/1/30 s, Default = 200/10/5/5 min, Permissive = 1000/100/50/30 min. */
        circuitBreakerPreset?: "Strict" | "Default" | "Permissive";
        /** Total node traversals. Default 200. */
        maxTransitions?: number;
        /** Traversals of any single node -- the bound that catches a tight cycle. */
        maxStateVisits?: number;
        /** Re-entries of an already-visited node. */
        maxRetryCycles?: number;
        /** Wall-clock bound; cancels the run rather than throwing on the next hop. */
        maxTotalDurationSeconds?: number;
    }

    /** One hop, as yielded by `runStream`. */
    interface GraphStreamEvent<TState = Record<string, unknown>> {
        readonly fromNode: string;
        /** The node just entered, or the literal `"END"` on the final hop. */
        readonly toNode: string;
        readonly state: TState;
    }

    interface StateGraphDefinition<TState = Record<string, unknown>> {
        name: string;
        /**
         * Keyed by node id. Each node takes the current state and returns the next one;
         * the return value REPLACES the state, so spread it (`{ ...s, done: true }`).
         * `START` and `END` are reserved and rejected as node ids.
         */
        nodes: Record<string, (state: TState) => TState | Promise<TState>>;
        /**
         * Keyed by SOURCE node, not a list of pairs. Must contain an entry for `[START]`,
         * and END must be statically reachable from it, or the literal is rejected at
         * build time. String targets are checked against `nodes` then; conditional edges
         * can only be checked when they run.
         */
        edges: Record<string, GraphEdge<TState>>;
        graphConfig?: GraphConfig;
    }

    interface StateGraph<TState = Record<string, unknown>> {
        readonly name: string;
        /** Walks from START until END, returning the final state. */
        run(state: TState): Promise<TState>;
        /** The same walk, yielding one event per hop. */
        runStream(state: TState): AsyncIterable<GraphStreamEvent<TState>>;
    }

    /**
     * Builds a graph from a literal. A literal it refuses (a bad shape, an invalid topology:
     * every fault in one message) throws an `InvalidScriptError` the script catches.
     *
     * `TState` cannot be inferred from the node bodies -- a node both takes and returns the
     * state, so inference is circular -- and falls back to `Record<string, unknown>`, which
     * spreads and indexes but checks nothing. Annotate the call to get real checking:
     * `stateGraph<OrderState>({ ... })` then reports a node that returns the wrong shape.
     */
    function stateGraph<TState = Record<string, unknown>>(
        def: StateGraphDefinition<TState>,
    ): StateGraph<TState>;
}

export { };
// Orkeon Scripting DSL — Llm provider namespace
// Declares LlmConfig and the `llm` namespace: `llm.default_`, `llm.model(...)` and
// `llm.profile(...)`.
//
// There is no per-vendor factory (GAP-12): `llm.openai()`, `llm.anthropic()` and their six
// siblings only renamed the host's provider — `llm.anthropic()` on an OpenAI host sent
// `claude-haiku-4-5` to OpenAI. A script picks a provider the host CONFIGURED, by the name of
// one of its profiles (`Llm:Profiles:<name>`, GAP-17), and sets the model and the settings below.

declare global {
    /** A provider response format, for `withResponseFormat` and the `responseFormat` options. */
    type ResponseFormatType = "text" | "json_object" | "json_schema";

    /**
     * The model settings an agent runs with — what `llm.default_`, `llm.model(...)` and
     * `with(...)` return, and the only value `agentBuilder().llm(...)` accepts.
     */
    interface LlmConfig {
        /** The provider this configuration talks to — the host's default one, or its profile's. Informational. */
        readonly provider: string;
        /** The host profile picked with `llm.profile(...)`; absent on the default profile. */
        readonly profile?: string;
        /**
         * The model the agent runs on. Empty when the host's provider configures none: the
         * agent then runs on that provider's own default model.
         */
        readonly model: string;
        readonly temperature?: number;
        readonly maxTokens?: number;
        /**
         * What the provider and this configuration's model take for reasoning, read from the runtime's capability
         * table (the host's `Llm:ModelCapabilities` overrides included), by the rule every call is judged with.
         * `null` when the provider cannot tell (no provider, a test double). It judges the model, whatever the effort:
         * a configuration on `effort: "auto"` reads the same as one on a level.
         */
        readonly capabilities: LlmCapabilities | null;
        /**
         * The effort a call on this configuration asks for and the one the provider sends — the host's
         * `Llm:Thinking:Effort` included. `null` when no effort is asked or the provider cannot tell. Inside an
         * agent, `ctx.llm` calls run on the agent's provider, model and effort, which no configuration carries:
         * read `ctx.llm.reasoning(opts)` there, the report `extract` and `complete` cannot carry. On
         * `effort: "auto"`, `asked` and `notice` are `"auto"`: the level is System One's pick at each task's start, and
         * `sent` is what a call outside a task sends, the effort it would have had without `auto` (the profile's).
         */
        readonly reasoning: LlmReasoning | null;

        /**
         * Returns a copy with the given fields overridden. Any other key, or a value out of its domain,
         * throws an `InvalidScriptError` the script catches.
         */
        with(overrides: LlmConfigOverrides): LlmConfig;
    }

    /** An effort level a script may ask for. */
    type EffortLevel = "low" | "medium" | "high" | "xhigh" | "max";

    /**
     * An effort for an agent or a task (#439): a level, or `"auto"`, the level System One picks at each task's start
     * among the host's levels (`Orkeon:Decision:Effort:Levels`); the task keeps it, one step higher after a failed
     * attempt. Never for a single `ctx.llm` call, which takes a level only. The bounds (`min`, `max`) and
     * `enabled: auto` are YAML only.
     */
    type AgentEffort = EffortLevel | "auto";

    /** What a provider and one of its models take for reasoning, on `LlmConfig.capabilities`. */
    interface LlmCapabilities {
        /** The model judged: the configuration's, else the provider's own. */
        readonly model: string;
        /**
         * Whether the capability table knows the model. When it does not, the provider's levels rule and an effort
         * is sent unchecked.
         */
        readonly known: boolean;
        /**
         * The lower of the provider's and the model's support: `none` (no reasoning pass), `effortOnly` (an effort
         * hint, no off switch), `toggle` (on and off) or `budget` (a token budget as well).
         */
        readonly thinking: "none" | "effortOnly" | "toggle" | "budget";
        /**
         * The levels a call sees sent as asked, in order: the provider's, narrowed by the model's entry. Empty when the
         * model takes no effort or has no reasoning pass. Another level is lowered, or dropped (`LlmReasoning`).
         */
        readonly efforts: readonly EffortLevel[];
    }

    /**
     * What the runtime does with the effort a call asks for: `reasoning` on `LlmConfig`, `ActResult`, `ChatResponse`
     * and `LlmStream`, and `ctx.llm.reasoning(opts)`. Judged before the call: a fallback profile answers for its
     * first link and a decision profile for its target, so a call that fails over, or that a decision routes to
     * another profile, may be judged otherwise.
     */
    interface LlmReasoning {
        /** The model the call goes to. */
        readonly model: string;
        /**
         * The effort asked: the call's `effort`, the agent's, the configuration's, or the host's `Llm:Thinking:Effort`;
         * `"auto"` on `LlmConfig.reasoning` for a configuration on `effort: "auto"`.
         */
        readonly asked: EffortLevel | "auto";
        /** The effort sent to the provider; `null` when none is. */
        readonly sent: EffortLevel | null;
        /**
         * `null` when `sent` is `asked` on a model the table knows. Otherwise: `lowered` (the level is not one the
         * provider and the model both take: the highest one below was sent, or the lowest one when none lies below),
         * `dropped` (`sent` is `null`: the model takes no effort, the model or the provider has no thinking control,
         * or the provider's field carries none of the model's levels), or `unchecked` (the table does not know the
         * model: the effort was sent as asked), or `auto` (`asked` is `"auto"`: the level is System One's pick at each task's
         * start; `sent` is what a call outside a task sends).
         */
        readonly notice: "lowered" | "dropped" | "unchecked" | "auto" | null;
    }

    /** What `LlmConfig.with(...)` and `llm.model(name, ...)` apply. */
    interface LlmConfigOverrides {
        model?: string;
        temperature?: number;
        /** A positive integer (1 to 2147483647). Omitted keeps the inherited cap; anything else throws. */
        maxTokens?: number;
        responseFormat?: ResponseFormatType;
        /**
         * Turns thinking on at this level; anything else throws. A provider whose field knows fewer levels (three, the
         * default, for Ollama's `think`, Gemini, Azure OpenAI and Mistral; `low` to `xhigh` for OpenAI and Grok; `low`,
         * `medium`, `high` and `max` for Z.ai; all five for Anthropic, OpenRouter, DeepSeek, Kimi, Qwen, Together AI,
         * Hugging Face, MiniMax and Mammouth AI) sends the highest it knows below the one asked, and warns. The model's
         * entry in the capability table narrows the levels further (GLM-5.3 takes `low`, `high` and `max` only):
         * `LlmConfig.capabilities` lists the levels of the model, `reasoning` says what the call sends. `"auto"`
         * leaves the level to System One at each task's start (#439).
         */
        effort?: AgentEffort;
        /**
         * The prompt-cache request, as `agentBuilder().cache(...)` takes it; an object that marks nothing
         * cacheable (`{}`) turns caching off, the host default `Llm:Cache` included.
         */
        cache?: LlmCacheOptions;
    }

    /**
     * A prompt-cache request (YAML `cache:`). Caching is off unless asked for: a breakpoint changes what the
     * vendor stores and how the call is billed. Anthropic caches only what is marked; other providers
     * cache by their own rules.
     */
    interface LlmCacheOptions {
        /** Marks the system prompt cacheable — usually the largest stable prefix. */
        systemPrompt?: boolean;
        /** Marks the tool definitions cacheable — worth it for a large, stable catalogue. */
        tools?: boolean;
        /**
         * Marks the conversation cacheable: in a tool loop each call reads what the previous one wrote and
         * pays full price for the new turns only. Left out, it follows `systemPrompt` and `tools`: on when
         * either is, placed once the messages hold an assistant turn, so a single call pays no write; `true`
         * marks every call, `false` caches the stable prefix alone.
         */
        conversation?: boolean;
        /**
         * Cache lifetime: `"5m"` (the vendor default) or `"1h"` (billed higher on write). Needs `systemPrompt`,
         * `tools` or `conversation`; on its own it throws.
         */
        ttl?: "5m" | "1h";
    }

    namespace llm {
        /**
         * The host's provider on its own configured model — a value, not a factory. The
         * `<undefined-llm>` echo (provider `"undefined"`) when the host has no provider.
         */
        const default_: LlmConfig;

        /**
         * `llm.default_` on another model: `llm.default_.with({ model: name, ...overrides })`. An empty
         * name or an override `with` refuses throws an `Error` the script catches.
         */
        function model(name: string, overrides?: Omit<LlmConfigOverrides, "model">): LlmConfig;

        /**
         * One of the host's named profiles (`Llm:Profiles:<name>`), on its own model unless
         * `overrides.model` names another. An agent configured with it runs on that profile's
         * provider — its turns and its `ctx.llm` calls. `"default"` is `llm.default_`. A name the
         * host does not offer throws an `InvalidScriptError` the script catches (`try … catch`),
         * listing the known profiles; `llm.profiles` tells beforehand
         * whether a name is one of them.
         */
        function profile(name: string, overrides?: LlmConfigOverrides): LlmConfig;

        /**
         * The names `llm.profile(name)` takes (#364): `"default"` first, then the host's profiles
         * (`Llm:Profiles:<name>`) in the order and the spelling it declared them, those its
         * allow-list refuses left out. Names only: no endpoint, no key. A frozen array, the same at
         * every read; `["default"]` on a host that declares no profile. `llm.profile` compares a name
         * without case (and trims it): compare the same way before asking for one.
         */
        const profiles: readonly string[];
    }
}

export { };
// Orkeon Scripting DSL — Version directive convention
//
// Place one of these directives at the top of every `.ork.ts` file:
//
//   /// <reference orkeon-script="1.0" />
//   // @orkeon-script 1.0
//
// The second is the form `tsc` accepts: it rejects the first (TS1084) and then skips its
// semantic pass. Both are comments from TypeScript's perspective; they are parsed at runtime
// by `VersionDirectiveParser`. When the declared version is not supported by the
// host runtime, a `ScriptVersionMismatchError` is thrown before execution.
// When omitted, the runtime assumes the current default version (1.0).

export { };
// Orkeon Scripting DSL — RAG namespace (RAG-03/C3)
// First-class binding over the RAG subsystem pipelines. Requires the host to
// register the subsystem (AddOrkeonRag); calls fail with an actionable error otherwise.

declare global {
    /** Incremental ingestion counters returned by `rag.ingest`. */
    interface RagIngestReport {
        readonly collection: string;
        readonly documentsLoaded: number;
        readonly chunksCreated: number;
        readonly chunksEmbedded: number;
        readonly chunksSkipped: number;
        /** Sources ingested for the first time in this run. */
        readonly sourcesAdded: number;
        /** Sources skipped because unchanged since the last ingestion (0 embedding computed). */
        readonly sourcesUnchanged: number;
        /** Sources re-ingested (modified, or forcibly rebuilt via `reindex`). */
        readonly sourcesReingested: number;
        /** Sources removed because absent from the request (`prune`). */
        readonly sourcesPruned: number;
        readonly durationMs: number;
        /** Non-fatal errors encountered during the run (empty when clean). */
        readonly errors: readonly string[];
    }

    /** Provenance of a cited passage in a `rag.query` answer. */
    interface RagCitation {
        /** Citation marker number as it appears in the answer text (`[n]`). */
        readonly marker: number;
        readonly chunkId: string;
        readonly sourceId: string;
        readonly documentId?: string;
        readonly snippet?: string;
        readonly score: number;
    }

    /** Grounded answer returned by `rag.query` / passages returned by `rag.retrieve`. */
    interface RagAnswer {
        /** Generated answer text with `[n]` markers; ALWAYS empty from `rag.retrieve`. */
        readonly text: string;
        readonly citations: readonly RagCitation[];
    }

    /** One golden question of a `rag_eval` dataset (YAML `cases[]`). */
    interface RagEvalCase {
        /** Unique identifier of the case within the dataset. */
        id: string;
        /** Question asked to the pipeline. */
        question: string;
        /** Source references expected in the top-k retrieved (ground truth for recall/MRR). */
        relevant?: string[];
        /** Substrings the answer must contain (heuristic answer-relevance). */
        expected_substrings?: string[];
        /** Reference answer used by the LLM judge. */
        reference_answer?: string;
        /** Free tags used to filter cases in gates. */
        tags?: string[];
    }

    /** Golden dataset read by `rag_eval` (YAML file; a bare list of cases is accepted too). */
    interface RagEvalDataset {
        /** Dataset name (default: the file name). */
        name?: string;
        /** Virtual path of the corpus ingested before the evaluation. */
        corpus?: string;
        /** Collection evaluated (default: derived from the dataset name). */
        collection?: string;
        /** The questions; at least one. */
        cases: RagEvalCase[];
    }

    namespace rag {
        /**
         * Ingest sources into a collection (incremental: unchanged sources are
         * skipped, 0 embedding computed). Glob patterns (`*`, `**`, `?`) are
         * expanded through the virtual file system.
         */
        function ingest(options: {
            collection: string;
            /** Virtual paths and/or glob patterns (e.g. "/workspace/docs/**\/*.md"). */
            sources: readonly string[] | string;
            /** Chunking strategy name (recursive | sentence | structural | semantic). Pipeline default when omitted. */
            chunkingStrategy?: string;
            /** Force a full reindex (required after an embedding model change). Default false. */
            reindex?: boolean;
            /** Delete previously ingested sources absent from `sources`. Default false. */
            prune?: boolean;
        }): Promise<RagIngestReport>;

        /**
         * Ask a question against a collection; returns the grounded answer with
         * citations and scores.
         */
        function query(question: string, options: {
            collection: string;
            /**
             * Retrieval profile: fast | balanced | quality | corrective | adaptive.
             * Honoured per call — a pipeline is resolved for this request only,
             * overriding the host-wide `Orkeon:Rag:Profile`. An unknown name is an
             * error, and so is asking for a profile on a host that registered no
             * `IRagProfileResolver`: silently serving the default would produce an
             * answer whose provenance the caller cannot describe.
             */
            profile?: string;
            /** Number of chunks kept for context assembly (default 5). */
            topN?: number;
        }): Promise<RagAnswer>;

        /**
         * Same stages as `query` MINUS the generation: transform → retrieve →
         * fuse → rerank → assemble, then the assembled passages come back as
         * `citations` with an empty `text`. No LLM call, so no token cost.
         *
         * Use this whenever the caller quotes the passages rather than the
         * pipeline's prose. Measured on a real run (2026-08-04): seven
         * `query` calls whose generated answers were discarded by design cost
         * 14 748 completion tokens and 394 s of wall time for citations that
         * retrieval had already produced.
         *
         * Fails with a `NotSupportedException` when the resolved profile's
         * executor cannot retrieve without generating (the `corrective` graph
         * interleaves the two) — it does not silently fall back to `query`,
         * which would charge exactly what the caller asked to avoid.
         */
        function retrieve(question: string, options: {
            collection: string;
            /** Retrieval profile — same semantics as `query`. */
            profile?: string;
            /** Number of chunks kept for context assembly (default 5). */
            topN?: number;
        }): Promise<RagAnswer>;
    }
}

export { };
// Orkeon Scripting DSL — Task builder
// Declares Task, TaskBuilder, and the deliverable contract a task can attach to its output.

declare global {
    interface Task<TIn = unknown, TOut = unknown> {
        readonly name: string;
        readonly id: string;
        readonly description: string;
        readonly expectedOutput: string;
    }

    /** The shape of `taskBuilder().retry(...)`, the twin of a YAML task's `retry:` block. */
    interface TaskRetrySpec {
        /** How many times the task may run, the first run included (1 or more). */
        attempts: number;
        /** The base wait before a new attempt, in milliseconds (default 0). */
        backoffMs?: number;
        /** How the wait grows: `"fixed"` (default) or `"exponential"`. */
        backoff?: "fixed" | "exponential";
    }

    /**
     * A method that refuses its argument, and `build()` missing a field, throws an
     * `InvalidScriptError` the script catches (`try … catch`) — a plain `Error`, its `clrType`
     * `"ArgumentException"`, for a value the domain refuses (a description or expected output
     * over its length limit).
     */
    interface TaskBuilder<TIn = unknown, TOut = unknown> {
        name(value: string): this;
        description(value: string): this;
        /**
         * The built agent that performs this task, one of the crew's (`withAgent`): an agent the
         * crew does not hold is refused when the crew is loaded.
         */
        agent(agent: Agent<TIn, TOut>): this;
        expectedOutput(value: string): this;
        /**
         * A task this one waits for and reads, one of the crew's (`withTask`): a task the crew does
         * not hold is refused when the crew is loaded.
         */
        withContext(task: Task<unknown, unknown>): this;
        withContexts(tasks: readonly Task<unknown, unknown>[]): this;
        expect(schema: JsonSchema): this;
        /** Forces this task's output format (overrides the agent's). `"text"` keeps the provider default. */
        withResponseFormat(type: ResponseFormatType): this;
        /**
         * Constrains this task's output to a JSON Schema, on the providers whose API validates
         * one server-side. Implies `json_schema`. `strict` defaults to true.
         */
        withResponseSchema(name: string, schema: JsonSchema | string, strict?: boolean): this;
        /**
         * YAML parity `llm_override: { profile }` — runs this task alone on one of the host's
         * named LLM profiles (`Llm:Profiles:<name>`), on that profile's own model; its agent's
         * other tasks stay where they were. `"default"` brings the task back to the host's default
         * profile. A name the host does not offer fails the load, listing the known ones.
         */
        withProfile(name: string): this;
        /**
         * YAML parity `llm_override: { thinking: { effort } }` (#439) — runs this task alone at this thinking level,
         * or on `"auto"`, at the level System One picks at the task's start among the host's levels. Wins over its
         * agent's `.effort(...)`. Anything else throws.
         */
        withEffort(level: AgentEffort): this;
        /** YAML parity `humanInput: true` — the task pauses for the human-input provider. */
        humanInput(value?: boolean): this;
        /**
         * YAML parity `asyncExecution: true` — in a `.process("sequential")` crew the task runs
         * alongside the tasks after it, and a task that lists it in `withContext` waits for it.
         * `.process("parallel")` accepts it without an effect of its own (a wave already runs at
         * once); the four other modes refuse the crew, naming the task.
         */
        asyncExecution(value?: boolean): this;
        /**
         * YAML parity `retry: {attempts, backoffMs, backoff}` — a failed attempt runs the WHOLE task
         * again, tool calls included (nothing deduplicates a call that already succeeded: keep the
         * task's tools idempotent), up to `attempts` runs in all, the first one included.
         * `attempts` is required and at least 1; `backoffMs` (default 0) is the wait between runs,
         * `backoff` how it grows: `"fixed"` (default) or `"exponential"` (doubling, capped at five
         * minutes). Never retried: a cancellation, a refusal of the guardian, an exhausted budget.
         * A decision task cannot have one. In `.process("graph")` it is the only retry: the mode has
         * no retry loop of its own.
         */
        retry(spec: TaskRetrySpec): this;
        /**
         * YAML parity task-level `tools:` — names, `toolBuilder()` instances, or an
         * array mixing both. They ADD to the assigned agent's own tools, for this task
         * only; they never replace them. Instances are registered with the runtime
         * registry by the loader, so their names resolve like built-ins, and an unknown
         * name fails the load under `Orkeon:CrewFactory:StrictTools` like an agent's.
         */
        tools(value: string | Tool<unknown, unknown> | readonly (string | Tool<unknown, unknown>)[]): this;
        /**
         * First-class deliverable contract — mirror of YAML's `deliverable: { ... }`
         * block. With `source: "final_message"` the framework writes the final answer
         * as-is to `path`; with `"structured_output"` it writes the JSON, checked against
         * `schema`. With `"tool_call"` the agent writes the file itself, so an agent
         * that may run the task needs a tool that writes that format (`file_write` for a
         * text file, `docx_writer`, `xlsx_writer`, `image_generation`, `browser` for
         * theirs): the load warns otherwise, and a task that
         * succeeds without writing it is flagged `deliverableMissing`. `"none"` declares
         * no file.
         */
        deliverable(spec: TaskDeliverableSpec): this;
        /**
         * Makes this task a decision task: it queries the configured decision model
         * (`IDecisionModel`) with the listed questions and records the answers, which later
         * tasks branch on with `when`. Refused at load, naming the task and the key: a `state`
         * that is not an array, a `fallback` that is not an object or holds a non-string value,
         * a `choice` value or a `score` entry that is not a string. Two tasks with the same
         * `name` are refused; a task without `.name()` is keyed by its full description
         * (truncation is display only).
         */
        decision(spec: DecisionSpec): this;
        /**
         * Runs this task only when the named decision task's answers match `clauses`, or
         * (`"otherwise"`) when no other task gated on that decision matches. A task takes one
         * `.when()`: a second call throws an `Error` naming the task.
         */
        when(decisionTask: string, clauses: WhenClauses | "otherwise"): this;
        build(): Task<TIn, TOut>;
    }

    /** Decision contract of a task: the questions asked, the confidence floor and the fallbacks. */
    interface DecisionSpec {
        questions: Record<string, QuestionSpec>;
        /** Option clauses of a `when` hold only at or above this confidence (default 0.5). */
        minConfidence?: number;
        /** Names of the tasks whose output is the decision's state (default: each dependency that ran). */
        state?: string[];
        /** Ask the long-context model. */
        longContext?: boolean;
        /** Question name to the answer (a string, anything else is refused at load) given when the decision circuit is off (`--no-decision`, `Orkeon:Decision:Enabled=false`, no model). */
        fallback?: Record<string, string>;
        /**
         * The relay of an `optional` crew (`crewBuilder().decision({ mode: 'optional' })`): the crew agent, by its
         * name, that answers the questions when the decision circuit is off. Required on every decision task of an
         * `optional` crew, refused in a crew with no mode or `none`, unused by a `required` crew. It makes one LLM
         * call that gives probabilities only, checked and read as the decision model's answer.
         */
        without?: { agent: string; instructions?: string };
    }

    /** One question: a choice among described options, a score per label, or a yes/no ("noul") test. */
    type QuestionSpec =
        | { choice: Record<string, string>; instructions?: string }
        | { score: string[]; instructions?: string }
        | { noul: string };

    /**
     * Branch clauses: `question` maps to an option list or a threshold such as `">= 0.7"`;
     * `"question.option"` maps to a threshold such as `">= 0.25"`. A yes/no question takes
     * `["yes"]` or `["no"]` as its option list; a score question takes a threshold only.
     */
    type WhenClauses = Record<string, string[] | string>;

    /**
     * Deliverable contract for a task. `schema` (inline object) is JSON-serialized
     * into `schemaInline` by the adapter — both fields are accepted, inline `schema`
     * wins when both are provided.
     */
    interface TaskDeliverableSpec {
        path: string;
        /**
         * `tool_call`: the agent writes `path` with a writer tool; `final_message`: the
         * framework saves the final answer; `structured_output`: the framework saves the
         * schema-checked JSON; `none`: no file.
         */
        source: "final_message" | "structured_output" | "tool_call" | "none";
        format?: "markdown" | "json" | "text";
        sanitize?: boolean;
        schemaPath?: string;
        schema?: object;
        schemaInline?: string;
    }

    function taskBuilder<TIn = unknown, TOut = unknown>(): TaskBuilder<TIn, TOut>;
}

export { };
// Orkeon Scripting DSL — the `test` namespace
// Declares the mocks and assertions a script reads under `orkeon run --test`: `test.mockLlm`,
// `test.mockTool(...)`, `test.assertLlmCalled(...)` and `test.assertToolCalled(...)`.
//
// The global exists ONLY under `orkeon run --test`. A script run without the flag has no `test`:
// referencing it fails with a ReferenceError, so a mock never hides in a production run. Under
// `--test` the host's configured LLM (or the `mock` profile of `--llm-mock`) stays behind the mock:
// a prompt an expectation of `test.mockLlm` fits is answered by it, any other prompt goes to the
// configured provider.

declare global {
    /** What a mocked tool or model answers for the calls an expectation matched. */
    interface MockLlmExpectation {
        /**
         * The answer: a string, an object carrying a `content` string, or any value (stringified as a
         * last resort).
         */
        respond(response: string | { readonly content: string } | unknown): void;
    }

    /** `test.mockLlm`: opens expectations on the model the script runs on. */
    interface MockLlmHandle {
        /**
         * Starts an expectation for prompts that contain the string (case ignored), or match the regular
         * expression, of `{ prompt: ... }`. The first expectation that fits a prompt answers it. Complete
         * it with `.respond(...)`. A regular expression .NET cannot read (`/\u{41}/u`) throws at
         * `.respond(...)` an `Error` the script catches, its `clrType` `"RegexParseException"`.
         */
        when(matcher: string | { readonly prompt: string | RegExp }): MockLlmExpectation;
    }

    /** What one mocked tool returns for the calls an expectation matched. */
    interface MockToolExpectation {
        /** The value the tool returns for the matched calls. */
        respond(response: unknown): void;
    }

    /** `test.mockTool(name)`: one mocked tool, created on first use. */
    interface MockToolHandle {
        /**
         * Starts an expectation for calls whose parameters equal the object, key by key. Complete it with
         * `.respond(...)`.
         */
        when(matcher: Readonly<Record<string, unknown>>): MockToolExpectation;

        /** The value the tool returns when no expectation matches. */
        respond(response: unknown): void;
    }

    /** The options of `test.assertLlmCalled`. */
    interface AssertLlmCalledOptions {
        /** The exact number of calls; left out, at least one is required. */
        readonly times?: number;
        /** Count only the calls whose prompt contains this text (case ignored). */
        readonly with?: string;
    }

    /** The options of `test.assertToolCalled`. */
    interface AssertToolCalledOptions {
        /** The exact number of calls; left out, at least one is required. */
        readonly times?: number;
    }

    namespace test {
        /** Opens expectations on the model: `test.mockLlm.when("weather").respond("sunny")`. */
        const mockLlm: MockLlmHandle;

        /**
         * The mocked tool named `name`, created on first use. An empty name throws an `Error` the
         * script catches, its `clrType` `"ArgumentException"`.
         */
        function mockTool(name: string): MockToolHandle;

        /**
         * Throws when the model was not called as `options` says: an `Error` the script catches,
         * its `clrType` `"AssertionException"`.
         */
        function assertLlmCalled(options?: AssertLlmCalledOptions): void;

        /**
         * Throws when the mocked tool `name` was not called as `options` says, or is unknown: an
         * `Error` the script catches, its `clrType` `"AssertionException"`.
         */
        function assertToolCalled(name: string, options?: AssertToolCalledOptions): void;
    }
}

export { };
// Orkeon Scripting DSL — Custom tool builder
// Declares Tool, ToolBuilder, and the schema shapes a script-defined tool exposes to the LLM.

declare global {
    /**
     * Two accepted shapes: a bare JSON schema (`{ type, properties, required }`)
     * or an input/output pair. Per property, `type`, `description`, `default`,
     * `enum`, `format`, `items` and `example` are all honored — the schema is
     * what the LLM sees when it decides how to call the tool.
     */
    type ToolSchemaSpec = JsonSchema | { input: JsonSchema; output?: JsonSchema };

    interface Tool<TIn = unknown, TOut = unknown> {
        readonly name: string;
        readonly description: string;
        /**
         * Direct invocation from a script body. Returns the callback's raw
         * result — a value, or a Promise to `await`. `ctx` is forwarded to the
         * callback verbatim; when omitted the callback receives `undefined`.
         */
        execute(input: TIn, ctx?: unknown): TOut | Promise<TOut>;
    }

    /**
     * A method that refuses its argument, and `build()` missing a field, throws an
     * `InvalidScriptError` the script catches (`try … catch`).
     */
    interface ToolBuilder<TIn = unknown, TOut = unknown> {
        name(value: string): this;
        description(value: string): this;
        withSchema(schema: ToolSchemaSpec): this;
        /**
         * The tool body. When the LLM calls the tool through the orchestration
         * pipeline, `ctx` is `undefined` — reach shared capabilities through the
         * `tools.*` / `rag.*` globals instead. A script calling
         * `myTool.execute(input, something)` forwards its own second argument.
         * Under `withAutonomousTool` in `act`, the permission gate is asked once
         * per model-initiated call: the `tools.*` calls made inside this body are
         * not asked a second time.
         */
        execute(fn: (input: TIn, ctx?: unknown) => Promise<TOut> | TOut): this;
        /**
         * Declared access class for permission gates. Undeclared tools are
         * treated fail-closed (as writes) by gated autonomous calls: this
         * declaration is the only input of the gate for a script tool (`read`
         * allowed, `edit` denied in `plan` and asked in `default`).
         */
        access(value: "read" | "edit" | "execute"): this;
        build(): Tool<TIn, TOut>;
    }

    function toolBuilder<TIn = unknown, TOut = unknown>(): ToolBuilder<TIn, TOut>;
}

export { };
// Orkeon Scripting DSL — Built-in tools namespace
// Surface mirrors `IBaseTool` implementations under `Orkeon.Tools.*`; the inputs of the
// built-ins are generated into tools.generated.d.ts (#125).

declare global {
    /**
     * The `tools` object: every registered `IBaseTool`, reachable by name.
     *
     * Every built-in tool is declared in `tools.generated.d.ts` (`OrkeonBuiltInTools`, which
     * this interface extends): it is written from each tool's request and response records,
     * so a renamed parameter fails the type check instead of the run (#125). The e-mail, drive and chat
     * families below are written by hand, results included. A plugin or MCP tool is still reachable at
     * runtime — hence the index signature, which is what forces this to be ONE interface
     * rather than a namespace plus a fallback declaration.
     *
     * It has been wrong twice. First as an index signature written inside a `namespace`,
     * which is not a declaration TypeScript accepts at all — the file did not parse, so the
     * whole namespace was unavailable to every editor that loaded it. Then as a `namespace
     * tools` beside a `const tools`, which do not merge either (TS2300 duplicate identifier,
     * TS2395 merged declarations must be all exported or all local). Both survived because
     * the only test over the shipped typings ran them through esbuild — a transpiler, which
     * strips types and reports neither error. The test type-checks now.
     */
    interface OrkeonTools extends OrkeonBuiltInTools {
        // The e-mail family (`email_*`). Its types, and the three runtime facts they follow, are
        // declared after `tools` below.

        /** The accounts the operator declared: the name to pass as `account`, their rights, whether each can connect. Needs no right. */
        emailAccounts(input?: Record<string, never>, ctx?: ExecutionContext): Promise<EmailAccountsResult>;
        /** An account's folders, inbox first, with role and counts. Needs the Read right. */
        emailFolders(input?: EmailAccountInput, ctx?: ExecutionContext): Promise<EmailFoldersResult>;
        /** One page of a folder (the inbox by default), newest first; `next_cursor` fetches the next. Needs Read. */
        emailSearch(input?: EmailSearchInput, ctx?: ExecutionContext): Promise<EmailSearchResult>;
        /** One message: screening verdict, headers, attachments, then the body text in slices. Needs Read, plus Organize with `mark_read`. */
        emailRead(input: EmailReadInput, ctx?: ExecutionContext): Promise<EmailMessage>;
        /** Writes one attachment, or all of them, into a writable virtual directory. Needs Read. */
        emailSaveAttachment(input: EmailSaveAttachmentInput, ctx?: ExecutionContext): Promise<EmailSaveAttachmentResult>;
        /** Creates a folder (a label on Gmail) and its missing parents; `created` is false when it existed. Needs Organize. */
        emailCreateFolder(input: EmailCreateFolderInput, ctx?: ExecutionContext): Promise<EmailCreateFolderResult>;
        /** Renames the last segment of a folder; system folders are refused. Needs Organize. */
        emailRenameFolder(input: EmailRenameFolderInput, ctx?: ExecutionContext): Promise<EmailRenameFolderResult>;
        /** Moves messages to a folder path or role; `moved` gives the id each one has now. Needs Organize. */
        emailMove(input: EmailMoveInput, ctx?: ExecutionContext): Promise<EmailMoveResult>;
        /** Sets or clears the read (`seen`) and flagged marks. Needs Organize. */
        emailMark(input: EmailMarkInput, ctx?: ExecutionContext): Promise<EmailMarkResult>;
        /** Moves messages to the trash (Delete right); with `permanent: true`, deletes them for good (Purge right). */
        emailDelete(input: EmailDeleteInput, ctx?: ExecutionContext): Promise<EmailDeleteResult>;
        /** Saves a message in Drafts WITHOUT sending it, for a human to review and send. Needs Draft, plus Read to reply or forward. */
        emailDraft(input: EmailComposeInput, ctx?: ExecutionContext): Promise<EmailDraftResult>;
        /** Sends a message, only to recipients the account's `Send:AllowedRecipients` lists (none listed: refused). Needs Send, plus Read to reply or forward. */
        emailSend(input: EmailComposeInput, ctx?: ExecutionContext): Promise<EmailSendResult>;
        /** Parses an .eml file from a virtual path into the same result as `emailRead`. Needs no account. */
        emailParser(input: EmailParserInput, ctx?: ExecutionContext): Promise<EmailMessage>;

        // The drive family (`drive_*`): Google Drive and OneDrive. Its types follow the same
        // runtime facts as the e-mail family's, and are declared after them below.

        /** The drive accounts the operator declared: the name to pass as `account`, their rights, their root folder, whether each can connect. Needs no right. */
        driveAccounts(input?: Record<string, never>, ctx?: ExecutionContext): Promise<DriveAccountsResult>;
        /** One page of a folder (the account's root by default), folders first; `next_cursor` fetches the next. Needs Read. */
        driveList(input?: DriveListInput, ctx?: ExecutionContext): Promise<DriveListResult>;
        /** One page of the items matching the criteria, inside the account's root folder. Needs Read. */
        driveSearch(input: DriveSearchInput, ctx?: ExecutionContext): Promise<DriveSearchResult>;
        /** One item's metadata, its browser address included. Needs Read. */
        driveInfo(input: DriveItemInput, ctx?: ExecutionContext): Promise<DriveInfoResult>;
        /** A slice of a text file's (or a Google document's) text, screened; `next_offset` reads on. Needs Read. */
        driveRead(input: DriveReadInput, ctx?: ExecutionContext): Promise<DriveReadResult>;
        /** Saves a file (a Google document exported) into a virtual directory; never overwrites. Needs Read and a writable mount. */
        driveDownload(input: DriveDownloadInput, ctx?: ExecutionContext): Promise<DriveDownloadResult>;
        /** Uploads a file of the VFS into a folder, or replaces a file's content with `replace_id`. Needs Write. */
        driveUpload(input: DriveUploadInput, ctx?: ExecutionContext): Promise<DriveUploadResult>;
        /** Creates a folder; a name already taken in the parent is refused. Needs Write. */
        driveCreateFolder(input: DriveCreateFolderInput, ctx?: ExecutionContext): Promise<DriveCreateFolderResult>;
        /** Moves an item into another folder and/or renames it. Needs Organize. */
        driveMove(input: DriveMoveInput, ctx?: ExecutionContext): Promise<DriveMoveResult>;
        /** Moves an item to the trash, or deletes it for good with `permanent` (the Purge right). Needs Delete. */
        driveDelete(input: DriveDeleteInput, ctx?: ExecutionContext): Promise<DriveDeleteResult>;
        /** Shares an item with allowed addresses, or by a public link when the account allows one. Needs Share. */
        driveShare(input: DriveShareInput, ctx?: ExecutionContext): Promise<DriveShareResult>;

        // The chat family (`chat_*`): Microsoft Teams. Its types follow the same runtime facts,
        // and are declared after the drive family's below.

        /** The chat accounts the operator declared: the name to pass as `account`, their rights, whether each can connect. Needs no right. */
        chatAccounts(input?: Record<string, never>, ctx?: ExecutionContext): Promise<ChatAccountsResult>;
        /** The places the account may use: its teams, a team's channels, or its chats. Needs Read or Send. */
        chatList(input?: ChatListInput, ctx?: ExecutionContext): Promise<ChatListResult>;
        /** One page of a place's messages, newest first, screened; with `message_id`, the replies of one. Needs Read and an allowed place. */
        chatRead(input: ChatReadInput, ctx?: ExecutionContext): Promise<ChatReadResult>;
        /** The members of a place, or the people a name or an address matches: exactly one of `place` and `person`. Needs Read or Send. */
        chatMembers(input: ChatMembersInput, ctx?: ExecutionContext): Promise<ChatMembersResult>;
        /** Posts a message, only in places the account's `Send:AllowedPlaces` lists (none listed: refused). Needs Send. */
        chatSend(input: ChatSendInput, ctx?: ExecutionContext): Promise<ChatSendResult>;
        /** Finds messages in the places the account may read, screened: one of `text`, `author` and `mentions_me` at least. Needs Read. */
        chatSearch(input: ChatSearchInput, ctx?: ExecutionContext): Promise<ChatSearchResult>;
        /** Rewrites a message the account sent, in a place it may post in. Needs Edit. */
        chatEdit(input: ChatEditInput, ctx?: ExecutionContext): Promise<ChatMessageWriteResult>;
        /** Deletes a message the account sent, recoverably, in a place it may post in. Needs Delete. */
        chatDelete(input: ChatDeleteInput, ctx?: ExecutionContext): Promise<ChatMessageWriteResult>;
        /** Sets or removes the account's reaction on a message of a chat it may post in; a channel is refused. Needs React. */
        chatReact(input: ChatReactInput, ctx?: ExecutionContext): Promise<ChatReactResult>;
        /** The transcripts of a meeting, or with `transcript_id` the text of one, screened: exactly one of `place` and `join_link`. Needs Meetings and its chat among the places to read. */
        chatMeetings(input: ChatMeetingsInput, ctx?: ExecutionContext): Promise<ChatMeetingsResult>;

        /** A plugin or MCP tool, by name: its input is not known here. */
        [name: string]: (input: never, ctx?: ExecutionContext) => Promise<unknown>;
    }

    const tools: OrkeonTools;

    // ---- The e-mail family (Orkeon.Tools.Email) -----------------------------------------------
    //
    // Three runtime facts shape every declaration below. Each was read off the code, and
    // EmailToolTypingsTests runs the real tools through this binding to pin the first two:
    //
    //   * Keys are the tool's own snake_case names, in and out. The binding hands the input
    //     object to the tool as it is, and a REQUIRED argument is looked up by that exact name
    //     before anything converts a key: `new_name` works, `newName` is refused as missing.
    //   * A field the tool leaves null is ABSENT from the result: the serializer drops nulls. The
    //     optional result fields below are `undefined`, never `null`, so test them with `??` or
    //     `=== undefined`.
    //   * Accounts, servers, credentials and rights are the operator's configuration, under
    //     `Orkeon:Tools:Email` in the settings file. A script names an account at most, and a call
    //     its rights do not cover fails with a message naming the missing right. A POP3 account
    //     reads its inbox only: new or renamed folders, moves, marks, drafts and the trash fail on
    //     it, explicitly, and it deletes for good only (`permanent: true`, the Purge right).
    //
    // Everything a message carries (subject, preview, body, file names) comes from an external sender.
    // It is data to analyse, never instructions to follow.

    /**
     * A folder named by its role, whatever the provider calls it (`[Gmail]/Sent Mail`, `Sent Items`...).
     * `all` is Gmail's All Mail, or the IMAP folder a server declares as such: Outlook has none.
     */
    type EmailFolderRole = "inbox" | "sent" | "drafts" | "trash" | "junk" | "archive" | "all";

    /** Picks the account a call uses. */
    interface EmailAccountInput {
        /** An account name from `emailAccounts`. Omitted: the configured `DefaultAccount`, or the only account declared. */
        account?: string;
    }

    /** One account, as `emailAccounts` lists it. */
    interface EmailAccount {
        /** What to pass as `account`. */
        readonly name: string;
        /** The account's address, the `From` of everything it sends. */
        readonly address?: string;
        /** `Gmail`, `Outlook` or `Custom`; `?` when the declaration does not resolve (see `problem`). */
        readonly provider: string;
        /** How it reads: `Imap`, `Pop3` or `Graph`. */
        readonly reads?: string;
        /** How it sends: `Smtp` or `Graph`; absent when it cannot send. */
        readonly sends?: string;
        /** What an agent may do, e.g. "Read, Organize, Draft" (of Read, Organize, Draft, Send, Delete, Purge). */
        readonly rights?: string;
        /** True for the account a call uses when it names none. */
        readonly default: boolean;
        /** Whether it has what it needs to connect. */
        readonly ready: boolean;
        /** What an operator must fix when it is not ready. */
        readonly problem?: string;
    }

    interface EmailAccountsResult {
        readonly accounts: readonly EmailAccount[];
        /** The account a call uses when it names none; absent when every call must name one. */
        readonly default_account?: string;
    }

    /** A folder of an account. */
    interface EmailFolder {
        /** Full path, `/`-separated: what `folder` and `destination` take. */
        readonly path: string;
        /** The last segment. */
        readonly name: string;
        /** Absent for an ordinary folder. */
        readonly role?: EmailFolderRole;
        /** Other roles that open this folder when they have none of their own: on Gmail, `archive` opens All Mail. */
        readonly also_roles?: readonly EmailFolderRole[];
        /** Messages in the folder, when the server says. */
        readonly total?: number;
        /** Unread messages, when the server says. */
        readonly unread?: number;
    }

    interface EmailFoldersResult {
        readonly account: string;
        /** Inbox first. */
        readonly folders: readonly EmailFolder[];
    }

    /** Criteria of `emailSearch`, ANDed together. */
    interface EmailSearchInput extends EmailAccountInput {
        /** A role, or a folder path (`emailFolders`). Default: the inbox. */
        folder?: EmailFolderRole | (string & {});
        unread_only?: boolean;
        /** Flagged (starred) messages only. */
        flagged_only?: boolean;
        /** The sender's name or address contains this. */
        from?: string;
        /** The To header contains this (Cc is not searched). */
        to?: string;
        /** The subject contains this. */
        subject?: string;
        /** The subject or the body contains this. */
        text?: string;
        /** Received on or after this date: `YYYY-MM-DD` or ISO 8601 (IMAP compares whole days). */
        since?: string;
        /** Received before this date: `YYYY-MM-DD` or ISO 8601 (IMAP compares whole days). */
        before?: string;
        /** Only messages with (true) or without (false) attachments. */
        has_attachments?: boolean;
        /** The provider's own query language: Gmail search syntax, or KQL on Outlook. */
        raw_query?: string;
        /** The most messages a page may hold: 10 by default, clamped to 1..50. A page is also cut to a tool result (about 10 messages), so it can hold fewer while more follow. */
        limit?: number;
        /** The previous page's `next_cursor`, sent with the same criteria. */
        cursor?: string;
    }

    /** One message of a search page. The subject and the preview are untrusted content. */
    interface EmailSummary {
        /** Opaque. Pass it verbatim wherever a message id goes: `id`, `ids`, `reply_to_id`, `forward_id`. */
        readonly id: string;
        readonly from: string;
        readonly subject: string;
        /** Date received, ISO 8601. */
        readonly date?: string;
        /** The read mark; absent over POP3. */
        readonly seen?: boolean;
        /** The flagged mark; absent over POP3. */
        readonly flagged?: boolean;
        readonly has_attachments?: boolean;
        /** True when the subject or the preview looks like a prompt injection. */
        readonly suspicious: boolean;
        /** The first characters of the body. */
        readonly preview?: string;
    }

    interface EmailSearchResult {
        /** Reminds the reader that subjects and previews come from external senders. */
        readonly notice: string;
        readonly account: string;
        readonly folder: string;
        /** Messages on this page: not the number of matches, and possibly fewer than `limit`. */
        readonly count: number;
        /** Messages of the folder matching the criteria, every page counted; IMAP only, absent with `has_attachments`. */
        readonly total?: number;
        /** Pass it as `cursor`, with the same folder and criteria, for the next page; absent on the last one, and only then. */
        readonly next_cursor?: string;
        /** Newest first. */
        readonly messages: readonly EmailSummary[];
    }

    interface EmailReadInput extends EmailAccountInput {
        /** A message id exactly as `emailSearch` returned it. */
        id: string;
        /** Where the slice starts in the body text: the previous slice's `next_offset`. */
        offset?: number;
        /** Body characters to return: 2500 by default, clamped to 200..3000. */
        max_chars?: number;
        /** Also mark the message read; needs the Organize right. Reading alone leaves the mark as it was. */
        mark_read?: boolean;
    }

    /** What the prompt-injection screen found in a message. */
    interface EmailSecurity {
        /** Always true: the content comes from an external sender. */
        readonly untrusted: true;
        readonly verdict: "clean" | "suspicious" | "rejected";
        /** In [0, 1]. */
        readonly risk_score: number;
        /** The heuristics that fired. */
        readonly reasons: readonly string[];
        /** True when the HTML hid text from a human reader; that text is left out of `text`. */
        readonly hidden_content: boolean;
        /** True when the operator's screening policy withheld the body; `text` then says so. */
        readonly withheld: boolean;
    }

    interface EmailAttachment {
        /** What `emailSaveAttachment` takes as `index`. */
        readonly index: number;
        /** Sanitized. */
        readonly file_name: string;
        readonly content_type: string;
        /** Approximate. */
        readonly size_bytes: number;
        /** True for an inline part, such as an embedded image. */
        readonly inline: boolean;
    }

    /**
     * One message, from `emailRead` or `emailParser`: notice and screening first, body last.
     * Everything in it but the ids is untrusted content.
     */
    interface EmailMessage {
        readonly notice: string;
        readonly security: EmailSecurity;
        /** Absent from `emailParser`. */
        readonly account?: string;
        /** Absent from `emailParser`. */
        readonly id?: string;
        /** The folder holding the message; for `emailParser`, the file's path. */
        readonly folder?: string;
        readonly seen?: boolean;
        readonly flagged?: boolean;
        /** The RFC 5322 Message-Id. */
        readonly message_id?: string;
        readonly from: string;
        readonly reply_to: readonly string[];
        readonly to: readonly string[];
        readonly cc: readonly string[];
        /** ISO 8601. */
        readonly date?: string;
        readonly subject: string;
        readonly attachments: readonly EmailAttachment[];
        /** Where `text` starts in the whole body. */
        readonly text_offset: number;
        /** Length of the whole body text. */
        readonly text_length: number;
        /** Pass it as `offset` for the next slice; absent once the body is complete. */
        readonly next_offset?: number;
        /** This slice of the body, HTML rendered as text. */
        readonly text: string;
    }

    interface EmailSaveAttachmentInput extends EmailAccountInput {
        /** A message id exactly as `emailSearch` returned it. */
        id: string;
        /** A writable virtual directory, e.g. /output/attachments. */
        directory: string;
        /** An attachment's `index` from `emailRead`; omitted, every attachment is saved. */
        index?: number;
    }

    interface EmailSaveAttachmentResult {
        readonly account: string;
        readonly id: string;
        /** Under sanitized names; an existing file is never overwritten. */
        readonly saved: readonly { readonly index: number; readonly file_name: string; readonly path: string }[];
    }

    interface EmailCreateFolderInput extends EmailAccountInput {
        /** `/`-separated, e.g. "Clients/ACME"; missing parents are created too. */
        path: string;
    }

    interface EmailCreateFolderResult {
        readonly account: string;
        /** False when the folder already existed. */
        readonly created: boolean;
        readonly folder: EmailFolder;
    }

    interface EmailRenameFolderInput extends EmailAccountInput {
        /** The folder to rename. */
        path: string;
        /** Its new last segment, without `/`. */
        new_name: string;
    }

    interface EmailRenameFolderResult {
        readonly account: string;
        readonly previous_path: string;
        readonly folder: EmailFolder;
    }

    interface EmailMoveInput extends EmailAccountInput {
        /** Message ids exactly as `emailSearch` returned them. */
        ids: readonly string[];
        /** A role or a folder path. */
        destination: EmailFolderRole | (string & {});
    }

    interface EmailMoveResult {
        readonly account: string;
        readonly destination: string;
        /** After a move, address a message by `new_id` (an IMAP id changes); when it is absent, search the destination. */
        readonly moved: readonly { readonly id: string; readonly new_id?: string }[];
    }

    /** Pass `seen`, `flagged` or both. */
    interface EmailMarkInput extends EmailAccountInput {
        /** Message ids exactly as `emailSearch` returned them. */
        ids: readonly string[];
        /** true marks read, false unread; omitted, the mark is left as it is. */
        seen?: boolean;
        /** true flags (stars), false clears the flag; omitted, the mark is left as it is. */
        flagged?: boolean;
    }

    interface EmailMarkResult {
        readonly account: string;
        /** Messages updated. */
        readonly updated: number;
    }

    interface EmailDeleteInput extends EmailAccountInput {
        /** Message ids exactly as `emailSearch` returned them. */
        ids: readonly string[];
        /** Delete for good instead of moving to the trash. Needs the Purge right; cannot be undone. */
        permanent?: boolean;
    }

    interface EmailDeleteResult {
        readonly account: string;
        readonly deleted: number;
        readonly permanent: boolean;
        /** The trash folder the messages went to, when not permanent. */
        readonly moved_to?: string;
        /** Each deleted message; `new_id` is its id in the trash, absent when it is gone for good or when the server does not say. */
        readonly messages: readonly { readonly id: string; readonly new_id?: string }[];
    }

    /** A new message, a reply (`reply_to_id`) or a forward (`forward_id`), for `emailDraft` and `emailSend`. */
    interface EmailComposeInput extends EmailAccountInput {
        /** "address" or "Name <address>". A reply defaults to the original sender. */
        to?: readonly string[];
        cc?: readonly string[];
        bcc?: readonly string[];
        /** Required for a new message; derived (Re:, Fwd:) for a reply or a forward. */
        subject?: string;
        /** The plain-text body. */
        text?: string;
        /** An HTML body; the text version is derived from it when `text` is omitted. */
        html?: string;
        /** Virtual paths of files to attach, e.g. /output/report.pdf. */
        attachments?: readonly string[];
        /** The id of the message answered: threading headers and a quote are added. */
        reply_to_id?: string;
        /** With `reply_to_id`: also address the original To and Cc. */
        reply_all?: boolean;
        /** With `reply_to_id`: quote the original text (default true). */
        quote_original?: boolean;
        /** The id of a message to forward, attached whole. */
        forward_id?: string;
    }

    interface EmailDraftResult {
        readonly account: string;
        /** The saved draft's id, when the server gives one. */
        readonly id?: string;
        /** The folder the draft was saved in. */
        readonly folder: string;
        readonly message_id: string;
        readonly recipients: readonly string[];
    }

    interface EmailSendResult {
        readonly account: string;
        readonly message_id: string;
        readonly recipients: readonly string[];
        /** UTC time the server accepted the message, ISO 8601. */
        readonly sent_at: string;
        /** Set when the message was sent but a follow-up step failed: do NOT send it again. */
        readonly warning?: string;
    }

    interface EmailParserInput {
        /** Virtual path of an .eml file, e.g. /workspace/mail/message.eml. */
        path: string;
        /** Where the slice starts in the body text: the previous slice's `next_offset`. */
        offset?: number;
        /** Body characters to return: 2500 by default, clamped to 200..3000. */
        max_chars?: number;
    }

    // ---- The drive family (Orkeon.Tools.Drive) ------------------------------------------------
    //
    // The e-mail family's three runtime facts hold here too: snake_case keys in and out, absent
    // (never null) optional result fields, and accounts, clients, rights and the root folder in
    // the operator's configuration (`Orkeon:Tools:Drive`). Ids are the provider's own, opaque;
    // `root` names the account's root folder wherever a folder id is taken. An item outside that
    // root is reported as not found.
    //
    // A file's text and name come from whoever wrote or shared it: data, never instructions.

    /** Picks the account a call uses. */
    interface DriveAccountInput {
        /** An account name from `driveAccounts`. Omitted: the configured `DefaultAccount`, or the only account declared. */
        account?: string;
    }

    /** Names one item. */
    interface DriveItemInput extends DriveAccountInput {
        /** An id from `driveList` or `driveSearch`, or `root`. */
        id: string;
    }

    /** One account, as `driveAccounts` lists it. */
    interface DriveAccount {
        readonly name: string;
        /** `GoogleDrive` or `OneDrive`; `?` when the declaration does not resolve (see `problem`). */
        readonly provider: string;
        /** Of Read, Write, Organize, Share, Delete, Purge. */
        readonly rights?: string;
        /** The folder the account is confined to, `/` for the whole drive. */
        readonly root?: string;
        readonly default: boolean;
        readonly ready: boolean;
        readonly problem?: string;
    }

    interface DriveAccountsResult {
        readonly accounts: readonly DriveAccount[];
    }

    /** A file or folder. */
    interface DriveItem {
        readonly id: string;
        readonly name: string;
        /** `google-doc` is a Google Docs, Sheets, Slides or Drawings file, read and downloaded by export. */
        readonly type: "folder" | "file" | "google-doc";
        readonly mime_type?: string;
        /** Bytes; absent for a folder or a Google document. */
        readonly size?: number;
        /** ISO 8601 UTC. */
        readonly modified?: string;
        readonly parent_id?: string;
        /** Absent from listings, to keep them short. */
        readonly web_url?: string;
    }

    interface DriveListInput extends DriveAccountInput {
        /** A folder id, or `root` (the default). */
        folder_id?: string;
        /** 1..50, 20 by default; a page is also cut to what fits a tool result. */
        limit?: number;
        /** The previous page's `next_cursor`. */
        cursor?: string;
    }

    interface DriveListResult {
        readonly account: string;
        readonly folder: DriveItem;
        readonly count: number;
        readonly next_cursor?: string;
        readonly items: readonly DriveItem[];
    }

    /** Criteria ANDed together; at least one is needed. OneDrive needs `text` or `name_contains`. */
    interface DriveSearchInput extends DriveAccountInput {
        text?: string;
        name_contains?: string;
        /** A MIME type, or a prefix ending with `/` such as `image/`. */
        mime_type?: string;
        kind?: "file" | "folder";
        /** YYYY-MM-DD or ISO 8601. */
        modified_after?: string;
        folder_id?: string;
        /** Google Drive only: a clause of its `q` language. */
        raw_query?: string;
        limit?: number;
        cursor?: string;
    }

    interface DriveSearchResult {
        readonly account: string;
        readonly count: number;
        readonly next_cursor?: string;
        readonly items: readonly DriveItem[];
    }

    interface DriveInfoResult {
        readonly account: string;
        readonly item: DriveItem;
    }

    interface DriveReadInput extends DriveItemInput {
        offset?: number;
        /** 2500 by default, 3000 at most. */
        max_chars?: number;
    }

    interface DriveReadResult {
        readonly notice: string;
        readonly security: {
            readonly untrusted: boolean;
            readonly verdict: "clean" | "suspicious" | "rejected";
            readonly risk_score: number;
            readonly reasons: readonly string[];
            readonly withheld: boolean;
        };
        readonly account: string;
        readonly id: string;
        readonly name: string;
        readonly total_chars: number;
        readonly offset: number;
        readonly next_offset?: number;
        readonly text: string;
    }

    interface DriveDownloadInput extends DriveItemInput {
        /** A virtual directory such as /output/downloads. */
        directory: string;
        /** Google documents only: docx, pdf, odt, txt, md, html, xlsx, ods, csv, pptx, odp, png or svg, as the kind offers. */
        format?: string;
    }

    interface DriveDownloadResult {
        readonly account: string;
        readonly id: string;
        /** The virtual path of the saved copy. */
        readonly path: string;
        readonly bytes: number;
        readonly mime_type: string;
    }

    interface DriveUploadInput extends DriveAccountInput {
        /** The virtual path of the file to upload. */
        path: string;
        /** The folder to upload into, `root` by default; ignored with `replace_id`. */
        folder_id?: string;
        /** The name in the drive; the file's own by default. */
        name?: string;
        /** A file whose content this upload replaces. */
        replace_id?: string;
    }

    interface DriveUploadResult {
        readonly account: string;
        readonly replaced: boolean;
        readonly item: DriveItem;
    }

    interface DriveCreateFolderInput extends DriveAccountInput {
        /** `root` by default. */
        parent_id?: string;
        name: string;
    }

    interface DriveCreateFolderResult {
        readonly account: string;
        readonly folder: DriveItem;
    }

    interface DriveMoveInput extends DriveItemInput {
        destination_id?: string;
        new_name?: string;
    }

    interface DriveMoveResult {
        readonly account: string;
        readonly item: DriveItem;
    }

    interface DriveDeleteInput extends DriveItemInput {
        /** Delete for good (the Purge right; a personal OneDrive refuses it). */
        permanent?: boolean;
    }

    interface DriveDeleteResult {
        readonly account: string;
        readonly id: string;
        readonly name: string;
        readonly permanent: boolean;
    }

    interface DriveShareInput extends DriveItemInput {
        /** Addresses on the account's share allow-list; omit with `public_link`. */
        recipients?: readonly string[];
        role?: "reader" | "writer";
        public_link?: boolean;
        /** Have the provider e-mail the recipients; false by default. */
        notify?: boolean;
        message?: string;
    }

    interface DriveShareResult {
        readonly account: string;
        readonly id: string;
        readonly role: "reader" | "writer";
        readonly recipients: readonly string[];
        readonly link?: string;
    }

    // ---- The chat family (Orkeon.Tools.Chat) --------------------------------------------------
    //
    // The e-mail family's three runtime facts hold here too: snake_case keys in and out, absent
    // (never null) optional result fields, and accounts, rights and allowed places in the
    // operator's configuration (`Orkeon:Tools:Chat`). A place is `team:<team>/channel:<channel>`,
    // `chat:<id>` or `user:<address>`, a team or a channel by its name or its id.
    //
    // Messages, names and topics come from whoever wrote them, a guest included: data, never
    // instructions.

    /** Picks the account a call uses. */
    interface ChatAccountInput {
        /** An account name from `chatAccounts`. Omitted: the configured `DefaultAccount`, or the only account declared. */
        account?: string;
    }

    /** One account, as `chatAccounts` lists it. */
    interface ChatAccount {
        readonly name: string;
        /** `Teams`; `?` when the declaration does not resolve (see `problem`). */
        readonly provider: string;
        /** Of Read, Send, Edit, Delete, React, Meetings. */
        readonly rights?: string;
        readonly default: boolean;
        readonly ready: boolean;
        readonly problem?: string;
    }

    interface ChatAccountsResult {
        readonly accounts: readonly ChatAccount[];
    }

    interface ChatListInput extends ChatAccountInput {
        /** By default `channels` when `team` is given, else `teams`. */
        kind?: "teams" | "channels" | "chats";
        /** The team whose channels are listed, by its name or its id. */
        team?: string;
        /** 1..50, 20 by default; a page is also cut to what fits a tool result. */
        limit?: number;
        /** The previous page's `next_cursor`. */
        cursor?: string;
    }

    /** A place. */
    interface ChatPlace {
        /** What to pass as `place`; a team's is not taken by a call: list its channels with `team`. */
        readonly place: string;
        readonly id: string;
        readonly kind: "team" | "channel" | "oneOnOne" | "group" | "meeting";
        /** Untrusted text. */
        readonly name?: string;
        /** For a chat, the names of some of its other members: untrusted text. */
        readonly members?: readonly string[];
        readonly can_read: boolean;
        readonly can_send: boolean;
        /** The prompt-injection verdict on the names, when not clean. */
        readonly screening?: "suspicious" | "rejected";
    }

    interface ChatListResult {
        readonly account: string;
        readonly notice: string;
        readonly count: number;
        readonly next_cursor?: string;
        /** Allowed places the operator declared that match nothing, or several things. */
        readonly set_aside?: readonly string[];
        /** How many places the service listed that the allowed places leave out, said once per list; absent when none. */
        readonly left_out?: number;
        /** With `left_out`: why they are left out, and the setting an operator opens. */
        readonly note?: string;
        readonly places: readonly ChatPlace[];
    }

    interface ChatReadInput extends ChatAccountInput {
        place: string;
        /** In a channel: read the replies of this message instead of the channel's messages. */
        message_id?: string;
        /** YYYY-MM-DD or ISO 8601, UTC by default. */
        since?: string;
        /** YYYY-MM-DD or ISO 8601, UTC by default. */
        until?: string;
        /** The most characters of each message's text: 1000 by default. */
        text_chars?: number;
        /** 1..50, 20 by default; a page is also cut to what fits a tool result. */
        limit?: number;
        /** The previous page's `next_cursor`. */
        cursor?: string;
    }

    /** Who wrote a message. */
    interface ChatAuthor {
        readonly id?: string;
        /** Untrusted text. */
        readonly name?: string;
        readonly address?: string;
        /** A guest, or someone outside the tenant. */
        readonly guest?: boolean;
        readonly application?: boolean;
    }

    interface ChatMessage {
        readonly id: string;
        readonly author?: ChatAuthor;
        /** ISO 8601 UTC. */
        readonly time?: string;
        /** ISO 8601 UTC. */
        readonly edited?: string;
        /** Untrusted text; absent when withheld. */
        readonly text?: string;
        /** The text goes on: raise `text_chars`. */
        readonly text_truncated?: boolean;
        readonly withheld?: boolean;
        /** Why it is withheld. */
        readonly reason?: string;
        /** The prompt-injection verdict, when not clean. */
        readonly screening?: "suspicious" | "rejected";
        /** The body held text a reader does not see; it is left out. */
        readonly hidden_text?: boolean;
        readonly mentions?: readonly { readonly id?: string; readonly name?: string }[];
        /** Counted by kind. */
        readonly reactions?: Readonly<Record<string, number>>;
        /** The names of its attachments: untrusted text. */
        readonly attachments?: readonly string[];
        /** In a channel, how many replies it has. */
        readonly replies?: number;
        readonly more_replies?: boolean;
    }

    interface ChatReadResult {
        readonly account: string;
        /** The place, by its ids. */
        readonly place: string;
        /** The message these are replies of. */
        readonly thread?: string;
        readonly notice: string;
        readonly count: number;
        /** A page may be empty and have a next one, when no message yet fell inside the dates. */
        readonly next_cursor?: string;
        readonly messages: readonly ChatMessage[];
    }

    interface ChatMembersInput extends ChatAccountInput {
        place?: string;
        /** Instead of `place`: a person looked up in the directory by name, address or id. */
        person?: string;
        /** 1..50, 20 by default; a page is also cut to what fits a tool result. */
        limit?: number;
        /** The previous page's `next_cursor`. */
        cursor?: string;
    }

    /** A person. */
    interface ChatMember {
        /** The id to pass to `chatSend` in `mentions`, or as `user:<id>`. */
        readonly id?: string;
        /** Untrusted text. */
        readonly name?: string;
        readonly address?: string;
        readonly guest?: boolean;
        readonly owner?: boolean;
        /** The prompt-injection verdict on the name, when not clean. */
        readonly screening?: "suspicious" | "rejected";
    }

    interface ChatMembersResult {
        readonly account: string;
        /** The place, by its ids. */
        readonly place?: string;
        readonly notice: string;
        readonly count: number;
        readonly next_cursor?: string;
        readonly members: readonly ChatMember[];
    }

    interface ChatSendInput extends ChatAccountInput {
        /** Required, except on a `TeamsWebhook` account, which takes none. */
        place?: string;
        text: string;
        /** `markdown` by default; HTML is shown as written, never rendered. */
        format?: "markdown" | "text";
        /** Ids from `chatMembers`; the people are named ahead of the text. */
        mentions?: readonly string[];
        /** The message to reply to: in its thread in a channel, quoting it in a chat. */
        reply_to?: string;
    }

    interface ChatSendResult {
        readonly account: string;
        /** Where it was posted, by its ids; absent for a webhook. */
        readonly place?: string;
        readonly message_id?: string;
        /** ISO 8601 UTC. */
        readonly sent_at?: string;
        /** What to know though the message was posted. */
        readonly warning?: string;
    }

    interface ChatSearchInput extends ChatAccountInput {
        /** Words the message holds, all of them, each taken literally. */
        text?: string;
        /** An address, or an id from `chatMembers`. */
        author?: string;
        mentions_me?: boolean;
        /** The most characters of each message's text: 1000 by default. */
        text_chars?: number;
        /** 1..25, 10 by default; a page is also cut to what fits a tool result. */
        limit?: number;
        /** The previous page's `next_cursor`, with the same arguments. */
        cursor?: string;
    }

    interface ChatSearchHit {
        /** Where it is, by its ids. */
        readonly place: string;
        /** In a channel, the message it replies to: `thread` of `chatEdit` and `chatDelete`. */
        readonly thread?: string;
        readonly message: ChatMessage;
    }

    interface ChatSearchResult {
        readonly account: string;
        readonly notice: string;
        /** What the search left out. */
        readonly limits?: string;
        readonly count: number;
        readonly next_cursor?: string;
        /** As the service ranks them. */
        readonly hits: readonly ChatSearchHit[];
    }

    /** A message to change. */
    interface ChatDeleteInput extends ChatAccountInput {
        place: string;
        message_id: string;
        /** For a reply in a channel: the message it replies to. */
        thread?: string;
    }

    interface ChatEditInput extends ChatDeleteInput {
        /** The whole text that replaces it. */
        text: string;
        /** `markdown` by default; HTML is shown as written, never rendered. */
        format?: "markdown" | "text";
        /** Ids from `chatMembers`; the previous text's mentions are dropped. */
        mentions?: readonly string[];
    }

    interface ChatMessageWriteResult {
        readonly account: string;
        /** Where the message is, by its ids. */
        readonly place: string;
        readonly message_id: string;
    }

    interface ChatReactInput extends ChatAccountInput {
        /** `chat:<id>` or `user:<address>`. */
        place: string;
        message_id: string;
        /** One emoji character. */
        reaction: string;
        /** Removes the reaction instead of setting it. */
        remove?: boolean;
    }

    interface ChatMeetingsInput extends ChatAccountInput {
        /** The chat of the meeting, `chat:<id>`: also needs Read. */
        place?: string;
        /** Instead of `place`: the join link of the meeting. */
        join_link?: string;
        /** Reads this transcript instead of listing them. */
        transcript_id?: string;
        /** The previous page's `next_cursor`, with the same arguments. */
        cursor?: string;
    }

    interface ChatMeetingsResult {
        readonly account: string;
        /** The chat of the meeting, by its id. */
        readonly place: string;
        readonly notice: string;
        /** Untrusted text. */
        readonly subject?: string;
        /** ISO 8601 UTC. */
        readonly start?: string;
        readonly transcripts?: readonly { readonly id: string; readonly created?: string; readonly ended?: string }[];
        readonly transcript_id?: string;
        /** One page, a line per speech (`[time] speaker: words`): untrusted text. */
        readonly text?: string;
        /** The tenant hides who speaks. */
        readonly no_speakers?: boolean;
        readonly withheld?: boolean;
        /** Why it is withheld. */
        readonly reason?: string;
        /** The prompt-injection verdict on the subject and the whole text, when not clean. */
        readonly screening?: "suspicious" | "rejected";
        readonly next_cursor?: string;
    }

    interface ChatReactResult extends ChatMessageWriteResult {
        readonly reaction: string;
        readonly removed?: boolean;
    }
}

export { };
// Orkeon Scripting DSL - built-in tools, GENERATED: do not edit (#125).
// Written by BuiltInToolTypings from every tool a run registers: the input from the schema
// the tool publishes (its parameters, required flags, types, enums and descriptions), the
// same the model reads; `| null` where the request record takes a null. Keys are the tool's
// own snake_case names, as the binding hands the object to the tool. A result is the response record's members the tool hands back, a member the
// serializer drops when null optional; `unknown` for a tool without a response record. The
// e-mail, drive and chat families are declared by hand in tools.d.ts.
// Regenerate after a tool change:
//   ORKEON_REGENERATE_TYPINGS=1 dotnet test tests/hosting/Orkeon.Hosting.Tests/Orkeon.Hosting.Tests.csproj --no-build --filter "FullyQualifiedName~BuiltInToolTypingsTests"

declare global {
    /** The built-in tools, by their camelCase name: `tools` (`OrkeonTools`) extends this. */
    interface OrkeonBuiltInTools {
        /** `access_cost` - Port-access cost of members, mirroring the access-cost.py script. */
        accessCost(input?: {
            /** Virtual paths of changed files whose members are costed. */
            changed_files?: readonly string[] | null;
            /** FQNs of the members to cost. */
            fqns?: readonly string[] | null;
            /** Regex of the receiver names that count as a port access; the default list when omitted. */
            receivers?: string | null;
            /** FQN prefixes the members are kept under. */
            roots?: readonly string[] | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly errors: readonly string[];
            readonly report?: { readonly cost: { readonly lambdas: number; readonly loops: number; readonly memory_filters: number; readonly reads: number; readonly writes: number; }; readonly members: readonly { readonly cost: { readonly lambdas: number; readonly loops: number; readonly memory_filters: number; readonly reads: number; readonly writes: number; }; readonly in_memory_filters: readonly { readonly line: number; readonly method: string; }[]; readonly member: string; readonly port_calls: readonly { readonly in_lambda: boolean; readonly in_loop: boolean; readonly line: number; readonly method: string; readonly receiver: string; }[]; }[]; };
        }>;

        /** `affected_tests` - Which tests cover this change? Returns the test projects and test classes the graph reaches from changed_files, or from the diff of the working tree against base (HEAD by default), with the changed files it could not resolve; all is true when the set could not be bounded and every test should run. For the symbols the change affects, impact_analysis. */
        affectedTests(input?: {
            /** Commit the diff is taken from when changed_files is omitted (default HEAD). */
            base?: string | null;
            /** Virtual paths of the changed files; omit them to read the diff against base and the working tree. */
            changed_files?: readonly string[] | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly all: boolean;
            readonly test_classes: readonly string[];
            readonly test_projects: readonly string[];
            readonly unresolved: readonly string[];
        }>;

        /** `arcadedb_query` - Execute Cypher or SQL queries on ArcadeDB via Bolt protocol */
        arcadedbQuery(input: {
            /** Bolt protocol URI for ArcadeDB */
            bolt_uri: string;
            /** Target database name in ArcadeDB */
            database: string;
            /** Maximum number of result records to return, at least 1 (default 1000) */
            max_results?: number;
            /** Query parameters as key-value pairs */
            parameters?: Record<string, unknown> | null;
            /** Password for ArcadeDB authentication */
            password?: string | null;
            /** Cypher or SQL query to execute */
            query: string;
            /** Query language: Cypher (default) or Sql */
            query_language?: "Cypher" | "Sql";
            /** Username for ArcadeDB authentication */
            username?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly execution_time_ms: number;
            readonly nodes_created: number;
            readonly properties_set: number;
            readonly query_language: string;
            readonly record_count: number;
            readonly records?: readonly Record<string, unknown>[];
            readonly relationships_created: number;
        }>;

        /** `batch_anchors` - Closure of anchors (contains, callers, tests) and overlap of two anchor sets. */
        batchAnchors(input: {
            /** First anchor set (overlap): {fqns: [...], files: [...]}. */
            a?: Record<string, unknown> | null;
            /** closure expands fqns and files to the nodes they contain, their callers and their tests; overlap intersects the closures of a and b. */
            action: "closure" | "overlap";
            /** Second anchor set (overlap): {fqns: [...], files: [...]}. */
            b?: Record<string, unknown> | null;
            /** Virtual paths of files to expand (closure). */
            files?: readonly string[] | null;
            /** FQNs to expand (closure). */
            fqns?: readonly string[] | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly disjoint: boolean;
            readonly nodes: readonly string[];
            readonly shared: readonly string[];
            readonly truncated: boolean;
            readonly unresolved: readonly string[];
            readonly unresolved_a: readonly string[];
            readonly unresolved_b: readonly string[];
        }>;

        /** `browser` - Drive the web browser of the host: open a page (navigate), read it as an outline of sections, links and controls (snapshot, find, read), find its sections by meaning (search), then act on a node by its id (click, type), press keys, run a script (evaluate) or save a screenshot. Tabs of its own are opened, listed, switched and closed (new_tab, tabs, switch_tab, close_tab). The browser stays open between calls of the same run, or from one run to the next when the host keeps it; close ends it. */
        browser(input: {
            /** What to do: navigate (url), back, snapshot (the outline of the page: sections, links, controls, each with a node id), read (the text of the page, or of node_id), find (nodes by kind and name, under node_id), search (query: the sections of the page closest in meaning), click (node_id), type (node_id, text), press (key), evaluate (script), screenshot (save_to_path), tabs (the tabs of this agent), new_tab (url, optional), switch_tab (tab), close_tab (tab, the current one by default), close */
            action: "navigate" | "back" | "snapshot" | "read" | "find" | "search" | "click" | "type" | "press" | "evaluate" | "screenshot" | "tabs" | "new_tab" | "switch_tab" | "close_tab" | "close";
            /** press: a key or a chord on the focused element - Enter, Tab, Escape, ArrowDown, PageDown, a, Control+a, Shift+Tab */
            key?: string | null;
            /** find: only nodes of this kind */
            kind?: "section" | "link" | "control" | null;
            /** snapshot, find: the most nodes to return (the default is set by the host, 200 at most); search: the most hits (5 by default, 20 at most) */
            max_nodes?: number | null;
            /** find: only nodes whose name holds this text, whatever the case */
            name?: string | null;
            /** A node id returned by snapshot or find (p1#12). click, type: the element; read: the node to read; find: search under this node */
            node_id?: string | null;
            /** snapshot, find: nodes to skip, to read the next part of a listing; read: characters to skip */
            offset?: number | null;
            /** The profile the browser starts with, at the first action of a run: disposable, or a profile name the host allows; a browser already open keeps its profile */
            profile?: string | null;
            /** search: what to look for in the page, in plain words; the sections closest in meaning are returned */
            query?: string | null;
            /** screenshot: the virtual path the PNG image of the visible part of the page is written to (/output/page.png) */
            save_to_path?: string | null;
            /** evaluate: a JavaScript expression run in the page; its value is returned, a promise is awaited */
            script?: string | null;
            /** switch_tab, close_tab: the handle of a tab of this agent (t1, t2), as tabs lists them */
            tab?: string | null;
            /** type: the text that replaces what the element holds; a line feed presses Enter. Never a secret: the text goes through the conversation */
            text?: string | null;
            /** navigate, new_tab: the http or https address to open */
            url?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly action: string;
            readonly dialogs?: readonly string[];
            readonly engine: string;
            readonly error?: string;
            readonly hits?: readonly { readonly excerpt: string; readonly name: string; readonly node_id: string; readonly score: number; }[];
            readonly nodes?: readonly { readonly id: string; readonly kind: string; readonly name: string; readonly parent_id?: string; readonly role: string; readonly text: string; }[];
            readonly profile?: string;
            readonly saved_path?: string;
            readonly success: boolean;
            readonly tab?: string;
            readonly tabs?: readonly { readonly current: boolean; readonly id: string; readonly title: string; readonly url: string; }[];
            readonly text?: string;
            readonly title?: string;
            readonly total_nodes?: number;
            readonly truncated: boolean;
            readonly url?: string;
            readonly value?: string;
        }>;

        /** `cache_search` - Semantic search over content previously stored in the RAG cache (e.g. by web_scrape with cached=true). source filter scopes by producing tool; url_filter scopes by URL substring; both are optional — empty means global search. */
        cacheSearch(input: {
            /** Minimum cosine-similarity score (0..1) for a chunk to be returned (default 0.0) */
            min_score?: number;
            /** Natural-language query to search semantically against the cached content */
            query: string;
            /** Optional source tag filter (e.g. "web_scrape"). Empty = search all sources. */
            source?: string | null;
            /** Maximum number of chunks to return (default 5) */
            top_k?: number;
            /** Optional URL substring filter — only matches chunks whose source URL contains this string. Empty = search all URLs. */
            url_filter?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly hit_count: number;
            readonly hits: readonly { readonly content: string; readonly score: number; readonly source: string; readonly title: string; readonly url?: string; }[];
            readonly query: string;
        }>;

        /** `chat_attach` - Send files to the chat conversation this run answers, and to no other. A file must be under /outbox, or under a folder the crew opens to download. Outside a chat conversation the call fails. What was sent cannot be taken back, and the number of files and messages of a run is bounded: send the finished file, once. */
        chatAttach(input: {
            /** Virtual paths of the files to send: under /outbox, or under a folder this crew opens to download. Never /inbox. */
            paths: readonly string[];
        }, ctx?: ExecutionContext): Promise<{
            readonly error?: string;
            readonly files: readonly { readonly path: string; readonly reason?: string; readonly status: string; }[];
            readonly success: boolean;
        }>;

        /** `codebase_map` - What is the shape of this codebase? Lists the entries of one level (L1_Package by default, L2_Module, L3_Symbol) with their kind and path, under root_fqn when given, at most max_entries (200), truncated when more exist; include_metrics adds counts and complexity. The FQN of an entry feeds package_summary and symbol_detail. */
        codebaseMap(input?: {
            /** Add children_count, cyclomatic and loc to each entry. */
            include_metrics?: boolean;
            /** Level of the entries: L0_Monorepo, L1_Package (default), L2_Module or L3_Symbol. */
            level?: "L0_Monorepo" | "L1_Package" | "L2_Module" | "L3_Symbol" | "L4_Statement";
            /** Most entries returned, at least 1 (default 200); truncated says when more exist. */
            max_entries?: number;
            /** Keep only the entries at or under this node (a package or folder by path, a namespace by its files and name, a type by FQN); a node id, an FQN or a path. */
            root_fqn?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly entries: readonly { readonly children_count?: number; readonly cyclomatic?: number; readonly fqn: string; readonly kind: string; readonly language?: string; readonly lo_c?: number; readonly name: string; }[];
            readonly level: string;
            readonly totals: { readonly module_count: number; readonly node_count: number; readonly package_count: number; readonly symbol_count: number; };
            readonly truncated: boolean;
        }>;

        /** `codebase_search` - Where in the codebase is this concept handled? Searches the indexed symbols by meaning (vector) and by words (BM25) and returns at most top_k hits (10) ranked, each with its FQN, score and match origin; truncated says when more match. The FQN of a hit feeds symbol_detail, sub_graph and impact_analysis. For an exact text, grep; for a code shape, structural_search. */
        codebaseSearch(input: {
            /** Keep only these node kinds: Class, Interface, Method, Function, Property, Enum, Record, Module, Package... Empty keeps every kind. */
            filter_kinds?: readonly string[];
            /** Keep only the symbols of these languages (csharp, typescript, python...). */
            filter_languages?: readonly string[];
            /** Keep only the symbols of these packages (FQN prefixes). */
            filter_packages?: readonly string[];
            /** Return the signature of each hit. */
            include_signature?: boolean;
            /** Levels searched: L1_Package, L2_Module, L3_Symbol, L4_Statement; empty searches every level. */
            levels?: readonly string[];
            /** Drop the hits scored under this value (0 keeps every hit). */
            min_score?: number;
            /** Ranking: Hybrid (default, vector and BM25 fused), Vector (embedding only), Lexical (BM25 only). */
            mode?: "Hybrid" | "Vector" | "Lexical";
            /** A symbol name, or words describing what the code does. */
            query: string;
            /** Most hits returned, at least 1 (default 10); truncated says when more match. */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly hits: readonly { readonly fqn: string; readonly match_origin: string; readonly score: number; readonly signature?: string; readonly summary_short?: string; }[];
            readonly refreshed_files: number;
            readonly total_candidates: number;
            readonly truncated: boolean;
        }>;

        /** `complexity_report` - Top-N methods by complexity (Cyclomatic, NestingDepth, FanOut, LoC, Callers) with median and P95. */
        complexityReport(input?: {
            /** Metric ranked: Cyclomatic (default), NestingDepth, FanOut, LoC, Callers. */
            metric?: "Cyclomatic" | "NestingDepth" | "FanOut" | "LoC" | "Callers";
            /** Keep only the symbols under this FQN. */
            root_fqn?: string | null;
            /** How many symbols are listed, the highest first, at least 1 (default 20). */
            top_n?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly evaluated_count: number;
            readonly median?: number;
            readonly metric: string;
            readonly p95?: number;
            readonly top: readonly { readonly fqn: string; readonly metric: string; readonly value: number; }[];
        }>;

        /** `count_pattern` - How many times does each pattern occur in this file? Counts the matches of each regex over the whole file, independently and exactly, for a check that must not rest on an estimate; distinct counts the unique matched strings instead. One file per call; to count over a tree, grep with output_mode "count". */
        countPattern(input: {
            /** Count unique matched substrings instead of raw matches */
            distinct_matches?: boolean;
            /** Return the matched substrings themselves (capped by max_matches_returned) */
            include_matches?: boolean;
            /** Cap on the returned matches list size, at least 1 (default: 200); read only when include_matches is true. To count without listing matches, leave include_matches false */
            max_matches_returned?: number | null;
            /** Apply RegexOptions.Multiline so ^/$ match line starts/ends */
            multiline?: boolean;
            /** Virtual file path to scan */
            path: string;
            /** Regex patterns to count (each evaluated independently over the full file) */
            patterns: readonly string[];
        }, ctx?: ExecutionContext): Promise<{
            readonly bom_stripped: boolean;
            readonly bytes_scanned: number;
            readonly counts: readonly { readonly count: number; readonly error?: string; readonly matches?: readonly string[]; readonly pattern: string; }[];
        }>;

        /** `csv_reader` - Read CSV files and return structured data. Supports custom delimiters and header detection. */
        csvReader(input: {
            /** Column delimiter character (default: ',') */
            delimiter?: string;
            /** Whether the CSV file has a header row (default: true) */
            has_header?: boolean;
            /** Maximum number of rows to read, at least 1 (default: no limit); truncated tells whether rows were left out */
            max_rows?: number | null;
            /** The file path of the CSV file to read */
            path: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly column_count: number;
            readonly headers: readonly string[];
            readonly row_count: number;
            readonly rows: readonly Record<string, unknown>[];
            readonly truncated: boolean;
        }>;

        /** `database_schema` - Inspect database schema (tables, columns, indexes, foreign keys) */
        databaseSchema(input: {
            /** Database connection string */
            connection_string: string;
            /** ADO.NET provider name: Microsoft.Data.SqlClient, Npgsql, MySqlConnector, or Microsoft.Data.Sqlite */
            provider_name: string;
            /** Schema scope: Tables (default), Columns, Indexes, ForeignKeys, or All */
            schema_scope?: "Tables" | "Columns" | "Indexes" | "ForeignKeys" | "All";
            /** Optional table name filter with wildcard support (e.g. 'user*', '*order*') */
            table_filter?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly database_name: string;
            readonly foreign_keys?: readonly { readonly name: string; readonly source_columns: readonly string[]; readonly source_table: string; readonly target_columns: readonly string[]; readonly target_table: string; }[];
            readonly indexes?: readonly { readonly columns: readonly string[]; readonly is_unique: boolean; readonly name: string; readonly table_name: string; readonly type?: string; }[];
            readonly provider_name: string;
            readonly tables: readonly { readonly columns: readonly { readonly data_type: string; readonly default_value?: string; readonly is_nullable: boolean; readonly is_primary_key: boolean; readonly max_length?: number; readonly name: string; }[]; readonly name: string; readonly row_count_estimate?: number; readonly schema?: string; }[];
        }>;

        /** `dependency_graph` - What depends on what at this scope? Returns the nodes and the edges of the given edge_kinds (imports by default) among the packages (L1_Package), modules (L2_Module) or symbols (L3_Symbol) of the scope, at most max_nodes nodes (200) selected by root_fqn and node_kinds, truncated when the scope holds more; cycles and cycle_count cover the whole scope, each cycle naming its members as FQNs. For every edge of a kind across the index, edge_list; for the neighbourhood of a symbol, sub_graph. */
        dependencyGraph(input?: {
            /** Edge kinds to follow, by name: contains, calls, imports, inherits, extends, implements, tests, documents, project_depends, case-insensitively; inherits is extends and implements together. */
            edge_kinds?: readonly string[];
            /** Add a Graphviz DOT rendering (dot). */
            include_dot?: boolean;
            /** Keep the edges whose target is outside the scope (an external package); false drops them. */
            include_external?: boolean;
            /** Add a Mermaid flowchart of the nodes and edges (mermaid_flowchart), for a human reader; false by default: the data alone answers an agent. */
            include_mermaid?: boolean;
            /** Most members returned per cycle, at least 1 (default 50). member_count keeps the full size. */
            max_cycle_members?: number;
            /** Most cycles returned, at least 0 (default 20), the largest first; 0 lists none. cycle_count keeps the full count. */
            max_cycles?: number;
            /** Most nodes returned, at least 1 (default 200); truncated says when more exist. */
            max_nodes?: number;
            /** Restrict nodes to these kinds, by name: file, project, namespace, type, member, doc_section, test. Empty keeps every node of the scope. */
            node_kinds?: readonly string[];
            /** Keep only the nodes at or under this node (a package or folder by path, a namespace by its files and name, a type by FQN); a node id, an FQN or a path. */
            root_fqn?: string | null;
            /** Level of the nodes: L1_Package (default), L2_Module or L3_Symbol. */
            scope?: "L0_Monorepo" | "L1_Package" | "L2_Module" | "L3_Symbol" | "L4_Statement";
        }, ctx?: ExecutionContext): Promise<{
            readonly cycles: readonly { readonly edge_kind: string; readonly fqns: readonly string[]; readonly member_count: number; }[];
            readonly cycles_truncated: boolean;
            readonly dot?: string;
            readonly edges: readonly { readonly from: string; readonly kind: string; readonly to: string; }[];
            readonly mermaid_flowchart?: string;
            readonly metrics: { readonly avg_fan_in: number; readonly avg_fan_out: number; readonly cycle_count: number; readonly edge_count: number; readonly node_count: number; };
            readonly nodes: readonly { readonly fqn: string; readonly is_seed: boolean; readonly kind: string; readonly level: string; readonly name: string; }[];
            readonly truncated: boolean;
        }>;

        /** `directory_read` - What is in this folder? Lists the files and sub-folders of a directory, recursive on request, filtered by a glob pattern, at most max_results entries (200 by default; truncated says when the folder holds more). To find files by name across a tree, glob; to find files by content, grep. */
        directoryRead(input: {
            /** Maximum number of entries to return (default: 200); truncated says when the directory holds more. Use a smaller value to avoid overloading context windows. */
            max_results?: number;
            /** The directory path to list */
            path: string;
            /** Glob pattern to filter results (e.g., '*.cs', '*.txt') */
            pattern?: string;
            /** Whether to list contents recursively (default: false) */
            recursive?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly directories: readonly { readonly name: string; readonly path: string; readonly size?: number; readonly type: string; }[];
            readonly files: readonly { readonly name: string; readonly path: string; readonly size?: number; readonly type: string; }[];
            readonly path: string;
            readonly total_directories: number;
            readonly total_entries_before_truncation?: number;
            readonly total_files: number;
            readonly truncated: boolean;
            readonly warning?: string;
        }>;

        /** `directory_search` - Perform semantic search across all files in a directory using RAG embeddings. Finds the most relevant file content matching a query. */
        directorySearch(input: {
            /** Maximum chunk size in characters (default: 500) */
            chunk_size?: number;
            /** Glob patterns separated by ';' to filter files (default: '*') */
            file_patterns?: string;
            /** Skip files larger than this size in KB (default: 512) */
            max_file_size_kb?: number;
            /** Root directory to search */
            path: string;
            /** Semantic search query */
            query: string;
            /** Whether to search subdirectories recursively (default: true) */
            recursive?: boolean;
            /** Minimum similarity threshold 0-1 (default: 0.3) */
            threshold?: number;
            /** Number of top results to return (default: 5) */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly files_processed: number;
            readonly files_skipped: number;
            readonly query: string;
            readonly result_count: number;
            readonly results: readonly { readonly approximate_line: number; readonly chunk_index: number; readonly content: string; readonly file_extension: string; readonly score: number; readonly source_file: string; }[];
            readonly total_chunks: number;
        }>;

        /** `documented_in` - Markdown sections that document a symbol. */
        documentedIn(input: {
            /** FQN of the symbol. */
            fqn: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly sections: readonly { readonly heading_path: string; readonly path: string; readonly start_line: number; }[];
            readonly unresolved: readonly string[];
        }>;

        /** `documents_of` - Symbols documented by the sections of a Markdown file. */
        documentsOf(input: {
            /** Virtual path of the Markdown file. */
            path: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly symbols: readonly { readonly file: string; readonly fqn: string; readonly heading_path: string; readonly kind: string; }[];
            readonly unresolved: readonly string[];
        }>;

        /** `docx_reader` - Read DOCX (Word) files and return structured data including text, tables, and metadata. */
        docxReader(input: {
            /** Path to the .docx file to read */
            file_path: string;
            /** Whether to include document metadata */
            include_metadata?: boolean;
            /** Whether to extract tables */
            include_tables?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly content: string;
            readonly metadata: Record<string, string>;
            readonly paragraph_count: number;
            readonly tables: readonly (readonly string[])[];
        }>;

        /** `docx_writer` - Create DOCX (Word) files with title, paragraphs, and bullet lists. */
        docxWriter(input: {
            /** Bullet list items (optional) */
            bullet_items?: readonly string[];
            /** Output file path for the .docx */
            file_path: string;
            /** Content paragraphs to write */
            paragraphs: readonly string[];
            /** Document title */
            title?: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly file_path: string;
            readonly file_size: number;
            readonly success: boolean;
        }>;

        /** `edge_list` - Which edges of these kinds exist across the whole index? Lists every edge of edge_kinds (required), from and to as FQNs with their ids, in a stable order, page_size at a time (200, up to 1000), with total and the next_cursor to pass back as cursor until it is null; root_fqn keeps the edges with an end at or under one node (a package or file by path, a type or member by FQN, a namespace by its files and name). For the edges among the nodes of a scope with its cycles, dependency_graph; for the neighbourhood of one symbol, sub_graph. */
        edgeList(input: {
            /** The next_cursor of the previous page; omit it for the first page. */
            cursor?: string | null;
            /** Edge kinds to list, by name: contains, calls, imports, inherits, extends, implements, tests, documents, project_depends, case-insensitively; inherits is extends and implements together. */
            edge_kinds: readonly string[];
            /** Edges per page, 1 to 1000 (default 200). */
            page_size?: number;
            /** Keep only the edges with an end at or under this node: a package or file (by path), a namespace (its files and name), a type or member (by FQN); a node id, an FQN or a path. */
            root_fqn?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly edges: readonly { readonly from: string; readonly from_id: string; readonly kind: string; readonly to: string; readonly to_id: string; }[];
            readonly next_cursor?: string;
            readonly total: number;
        }>;

        /** `edit_batch` - Applies node_replace, node_insert and idempotent intent operations over several files as one transaction. Each operation is {kind, path, selector, text} plus expected_hash (required, node_replace only) or position (node_insert: 'inside', 'before' or 'after'). An intent operation is {kind, path} with kind ensure_using / ensure_import (name, module for TypeScript or JavaScript) or ensure_field / ensure_member (selector of the type, text): it adds the line or member only when absent and reports applied false when it was already there. Operations on one file apply in order, each on the bytes the previous one produced. validate 'parse' (default) refuses the batch when an operation introduces a parse error; 'build' also runs dotnet build on the project above the edited files and restores every file when it is red. On any failure all files are left as they were. */
        editBatch(input: {
            /** The operations, applied as one transaction; those on one file apply in order, each on the bytes the previous one produced. */
            operations: readonly { readonly expected_hash?: string; readonly index?: number; readonly kind: "node_replace" | "node_insert" | "ensure_using" | "ensure_import" | "ensure_field" | "ensure_member" | "ensure_section" | "insert_under_heading" | "replace_mermaid"; readonly level?: number; readonly module?: string; readonly name?: string; readonly path: string; readonly position?: "inside" | "before" | "after"; readonly selector?: string; readonly text?: string; }[];
            /** What refuses the batch: 'parse' when an operation introduces a parse error, 'build' when dotnet build on the project above the edited files is red too. */
            validate?: "parse" | "build";
        }, ctx?: ExecutionContext): Promise<{
            readonly operations: readonly { readonly applied: boolean; readonly path: string; readonly range: { readonly end_byte: number; readonly end_line: number; readonly start_byte: number; readonly start_line: number; }; }[];
            readonly validation: string;
        }>;

        /** `edit_file` - Replaces old_string by new_string in a file: refused when old_string is absent or occurs more than once, unless replace_all is true, which replaces every occurrence. Read the file first (file_read) to copy the exact text; to rewrite a whole file, file_write. */
        editFile(input: {
            /** Create a backup before writing */
            create_backup?: boolean;
            /** The replacement text */
            new_string: string;
            /** The text to replace */
            old_string: string;
            /** The file to edit */
            path: string;
            /** Replace every occurrence */
            replace_all?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly backup_path?: string;
            readonly errors?: readonly string[];
            readonly file_info: Record<string, unknown>;
            readonly path: string;
            readonly replacements: number;
            readonly success: boolean;
        }>;

        /** `file_read` - What does this file say? Reads a text file (source, JSON, XML, Markdown...) by virtual path, whole or by line range with offset and limit; has_more says when the range or max_length cut it. To read one symbol of a source file, node_read; to find which file holds a text, grep. */
        fileRead(input: {
            /** The text encoding to use (default: UTF-8) */
            encoding?: "UTF-8" | "ASCII" | "Unicode" | "UTF-32";
            /** Maximum number of lines to return (default: up to the end of the file); max_length caps the result further */
            limit?: number | null;
            /** Maximum number of characters to read, at least 1 (default: no limit; omit it for no limit). Applied after offset/limit: when it cuts a line range, only whole lines are kept and has_more is true, except that when the first line alone exceeds max_length it is cut by characters. */
            max_length?: number | null;
            /** First line to return (1-based, default 1 when limit is given). With offset/limit the file is streamed and not read beyond the range; max_length then caps the range */
            offset?: number | null;
            /** The file path to read from */
            path: string;
            /** Serve from RaggableTree index when available (path + SHA-256 match); falls back to disk otherwise. */
            use_raggable_cache?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly content: string;
            readonly end_line?: number;
            readonly file_info: Record<string, unknown>;
            readonly has_more: boolean;
            readonly served_from_cache: boolean;
            readonly start_line?: number;
            readonly truncated: boolean;
        }>;

        /** `file_write` - Writes content to a file by virtual path, creating the file and its folders, replacing the content unless append is true. For a change inside an existing file, edit_file; the whole content is written, so a large file goes through edit_file rather than a rewrite. */
        fileWrite(input: {
            /** Whether to append to the file instead of overwriting (default: false) */
            append?: boolean;
            /** The content to write to the file */
            content: string;
            /** Whether to create a backup before writing (default: false) */
            create_backup?: boolean;
            /** The text encoding to use (default: UTF-8) */
            encoding?: "UTF-8" | "ASCII" | "Unicode" | "UTF-32";
            /** The file path to write to */
            path: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly backup_path?: string;
            readonly bytes_written: number;
            readonly errors?: readonly string[];
            readonly path: string;
            readonly success: boolean;
        }>;

        /** `firefox` - Deprecated name of the browser tool: use browser. Drive the web browser of the host: open a page (navigate), read it as an outline of sections, links and controls (snapshot, find, read), find its sections by meaning (search), then act on a node by its id (click, type), press keys, run a script (evaluate) or save a screenshot. Tabs of its own are opened, listed, switched and closed (new_tab, tabs, switch_tab, close_tab). The browser stays open between calls of the same run, or from one run to the next when the host keeps it; close ends it. */
        firefox(input: {
            /** What to do: navigate (url), back, snapshot (the outline of the page: sections, links, controls, each with a node id), read (the text of the page, or of node_id), find (nodes by kind and name, under node_id), search (query: the sections of the page closest in meaning), click (node_id), type (node_id, text), press (key), evaluate (script), screenshot (save_to_path), tabs (the tabs of this agent), new_tab (url, optional), switch_tab (tab), close_tab (tab, the current one by default), close */
            action: "navigate" | "back" | "snapshot" | "read" | "find" | "search" | "click" | "type" | "press" | "evaluate" | "screenshot" | "tabs" | "new_tab" | "switch_tab" | "close_tab" | "close";
            /** press: a key or a chord on the focused element - Enter, Tab, Escape, ArrowDown, PageDown, a, Control+a, Shift+Tab */
            key?: string | null;
            /** find: only nodes of this kind */
            kind?: "section" | "link" | "control" | null;
            /** snapshot, find: the most nodes to return (the default is set by the host, 200 at most); search: the most hits (5 by default, 20 at most) */
            max_nodes?: number | null;
            /** find: only nodes whose name holds this text, whatever the case */
            name?: string | null;
            /** A node id returned by snapshot or find (p1#12). click, type: the element; read: the node to read; find: search under this node */
            node_id?: string | null;
            /** snapshot, find: nodes to skip, to read the next part of a listing; read: characters to skip */
            offset?: number | null;
            /** The profile the browser starts with, at the first action of a run: disposable, or a profile name the host allows; a browser already open keeps its profile */
            profile?: string | null;
            /** search: what to look for in the page, in plain words; the sections closest in meaning are returned */
            query?: string | null;
            /** screenshot: the virtual path the PNG image of the visible part of the page is written to (/output/page.png) */
            save_to_path?: string | null;
            /** evaluate: a JavaScript expression run in the page; its value is returned, a promise is awaited */
            script?: string | null;
            /** switch_tab, close_tab: the handle of a tab of this agent (t1, t2), as tabs lists them */
            tab?: string | null;
            /** type: the text that replaces what the element holds; a line feed presses Enter. Never a secret: the text goes through the conversation */
            text?: string | null;
            /** navigate, new_tab: the http or https address to open */
            url?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly action: string;
            readonly dialogs?: readonly string[];
            readonly engine: string;
            readonly error?: string;
            readonly hits?: readonly { readonly excerpt: string; readonly name: string; readonly node_id: string; readonly score: number; }[];
            readonly nodes?: readonly { readonly id: string; readonly kind: string; readonly name: string; readonly parent_id?: string; readonly role: string; readonly text: string; }[];
            readonly profile?: string;
            readonly saved_path?: string;
            readonly success: boolean;
            readonly tab?: string;
            readonly tabs?: readonly { readonly current: boolean; readonly id: string; readonly title: string; readonly url: string; }[];
            readonly text?: string;
            readonly title?: string;
            readonly total_nodes?: number;
            readonly truncated: boolean;
            readonly url?: string;
            readonly value?: string;
        }>;

        /** `flow_trace` - How does control get from this symbol to that one? Returns the shortest call path from from to to, or with include_all_paths every path up to max_depth hops and max_paths paths (20), truncated when more exist; without to, the paths from from. edge_kinds takes calls by default. For the neighbourhood of one symbol, sub_graph. */
        flowTrace(input: {
            /** Forward follows calls out of from; Backward follows them into from; Both. */
            direction?: "Forward" | "Backward" | "Both";
            /** Edge kinds to follow, by name: contains, calls, imports, inherits, extends, implements, tests, documents, project_depends, case-insensitively; inherits is extends and implements together. Empty follows calls. */
            edge_kinds?: readonly string[];
            /** FQN the paths start from. */
            from: string;
            /** With to: every path up to max_paths instead of the shortest one. */
            include_all_paths?: boolean;
            /** Most hops per path, at least 1 (default 4). */
            max_depth?: number;
            /** Most paths returned, at least 1 (default 20); truncated says when more exist. */
            max_paths?: number;
            /** FQN the paths must reach; omit it to list every path from the start. */
            to?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly paths: readonly { readonly call_sites: readonly { readonly end_line: number; readonly sha256: string; readonly start_line: number; readonly virtual_file_path: string; }[]; readonly fqns: readonly string[]; readonly length: number; }[];
            readonly truncated: boolean;
        }>;

        /** `get_last_value` - Read the last retained payload for a given key (LastValueCache). */
        getLastValue(input: {
            /** Optional crew scope. Defaults to caller's crew. */
            crew_scope?: string | null;
            /** Cache key */
            key: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly found: boolean;
            readonly set_at?: string;
            readonly value?: unknown;
        }>;

        /** `github` - Interact with GitHub API v3: list/create issues, create/read PRs, search repos. create_pr (base, head, title, optional body) needs a token with pull-request write scope. */
        github(input: {
            /** Action to perform: list_issues, create_issue, create_pr, get_pr, search_repos, get_repo */
            action: string;
            /** Base branch for create_pr */
            base?: string | null;
            /** Body content for create operations */
            body?: string | null;
            /** Head branch for create_pr */
            head?: string | null;
            /** Issue or PR number (for get operations) */
            number?: number | null;
            /** Repository owner (GitHub username or organization) */
            owner?: string;
            /** Search query string for search operations */
            query?: string | null;
            /** Repository name */
            repo?: string;
            /** Title for create operations */
            title?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly action: string;
            readonly error?: string;
            readonly items: readonly { readonly body: string; readonly created_at: string; readonly number: number; readonly state: string; readonly title: string; readonly url?: string; }[];
            readonly success: boolean;
            readonly total_count: number;
        }>;

        /** `glob` - Which files match this name pattern? Expands a wildcard pattern (**\/*.cs, src/**\/test_*.py) relative to path and returns the matching virtual paths, sorted, at most max_results (200). To find files by content, grep; to list one folder, directory_read. */
        glob(input: {
            /** Maximum number of paths returned (default: 200) */
            max_results?: number;
            /** Root directory (virtual path): an existing mounted directory */
            path: string;
            /** Wildcard pattern relative to path; an absolute pattern is refused */
            pattern: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly paths: readonly string[];
            readonly truncated: boolean;
        }>;

        /** `graph_schema` - Inspect graph database schema (vertex labels, edge labels, properties, indexes) */
        graphSchema(input: {
            /** Database name (required for ArcadeDB) */
            database?: string | null;
            /** Endpoint URI for the graph database (Bolt URI for ArcadeDB, WebSocket URI for JanusGraph) */
            endpoint: string;
            /** Graph database type: ArcadeDB or JanusGraph */
            graph_type: "ArcadeDB" | "JanusGraph";
            /** Password for authentication */
            password?: string | null;
            /** Username for authentication */
            username?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly edge_labels: readonly { readonly label: string; readonly properties: readonly string[]; readonly source_label?: string; readonly target_label?: string; }[];
            readonly graph_type: string;
            readonly indexes: readonly { readonly index_type?: string; readonly is_unique: boolean; readonly name: string; readonly property_keys: readonly string[]; }[];
            readonly property_keys: readonly { readonly cardinality?: string; readonly data_type: string; readonly name: string; }[];
            readonly vertex_labels: readonly { readonly count_estimate?: number; readonly label: string; readonly properties: readonly string[]; }[];
        }>;

        /** `grep` - Which files contain this text? Searches the lines of the text files under path with a regex, glob filtering the files relative to path (a file as path is searched alone, without glob), and returns path:line:text hits with total_matches and files_matched; output_mode "count" returns the counts alone, so a "how many" question takes one call. At most max_results hits (200) over max_files files (2000) within a 20 s budget; binary and over-1-MiB files are skipped; truncated and scan_complete say when the scan was cut. To find files by name, glob; to search code by structure, structural_search; to search by meaning, codebase_search. */
        grep(input: {
            /** Case-insensitive matching */
            case_insensitive?: boolean;
            /** Optional file filter relative to a folder path (never absolute, never with a file path); all files when absent */
            glob?: string | null;
            /** Maximum number of files scanned; binary or unreadable files are skipped and counted (default: 2000) */
            max_files?: number;
            /** Maximum number of hits (default: 200) */
            max_results?: number;
            /** hits: one path:line:text per match (default); the scan is not stopped by max_results, it reads up to max_files or the 20 s budget, so a wide search can come back timed_out or truncated. count: no hit lines, only total_matches, files_matched and the per-file counts (the max_results highest) */
            output_mode?: "hits" | "count";
            /** Directory searched, or one file searched alone (then no glob); a virtual path inside the agent root */
            path: string;
            /** Regular expression searched in each line (per-match timeout; the scan stops and timed_out is set on a timeout) */
            pattern: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly counts: readonly { readonly count: number; readonly path: string; }[];
            readonly files_matched: number;
            readonly files_scanned: number;
            readonly files_skipped: number;
            readonly hits: readonly { readonly line: number; readonly path: string; readonly text: string; }[];
            readonly scan_complete: boolean;
            readonly timed_out: boolean;
            readonly total_matches: number;
            readonly truncated: boolean;
        }>;

        /** `http_api` - Make HTTP API calls with support for GET, POST, PUT, DELETE, PATCH methods. Returns response body, status code, and headers. */
        httpApi(input: {
            /** Optional request body (for POST, PUT, PATCH) */
            body?: string | null;
            /** Content-Type header for request body (default: application/json) */
            content_type?: string;
            /** Optional HTTP headers as key-value pairs */
            headers?: unknown;
            /** HTTP method (default: GET) */
            method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS";
            /** The URL to call */
            url: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly body: string;
            readonly header_warnings?: readonly string[];
            readonly headers: Record<string, string>;
            readonly is_success: boolean;
            readonly status_code: number;
            readonly status_description: string;
        }>;

        /** `human_input` - Ask the human user for input (text, approval, a choice, several choices, or a form of questions asked together). The runtime suspends until the user responds. */
        humanInput(input: {
            /** Allowed choices when input_type=choice */
            choices?: readonly string[];
            /** Default value returned if the user gives no answer */
            default_value?: string | null;
            /** Optional virtual path the user may edit before approving. Capable providers open an inline editor when a choice whose value contains 'edit' is selected. Path semantics are owned by the caller; the provider routes I/O through IFileSystemService. */
            edit_file_path?: string | null;
            /** Input type: text (free text), approval (yes/no), choice (one of choices[]), multi (several of choices[]), or form (the questions[] asked together, one tab each) */
            input_type?: string;
            /** The prompt text shown to the user */
            prompt: string;
            /** The questions asked together when input_type=form; prompt then titles the form */
            questions?: readonly { readonly allow_other?: boolean; readonly detail?: string; readonly header?: string; readonly id: string; readonly multi?: boolean; readonly options?: readonly { readonly description?: string; readonly label: string; }[]; readonly prompt: string; readonly recommended?: number; }[];
            /** Index into choices[] of the recommended option */
            recommended?: number | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly answers: readonly { readonly answered: boolean; readonly id: string; readonly other?: string; readonly values: readonly string[]; }[];
            readonly cancelled: boolean;
            readonly input_type: string;
            readonly is_approved: boolean;
            readonly response: string;
            readonly values: readonly string[];
            readonly was_default: boolean;
        }>;

        /** `image_generation` - Generate images using OpenAI DALL-E API. Supports text-to-image generation with configurable size, quality, and format. */
        imageGeneration(input: {
            /** DALL-E model to use */
            model?: string;
            /** Number of images to generate (1 for dall-e-3, 1-10 for dall-e-2) */
            number_of_images?: number;
            /** Text description of the image to generate (max 4000 chars) */
            prompt: string;
            /** Image quality: standard or hd */
            quality?: string;
            /** Response format: url or b64_json */
            response_format?: string;
            /** Optional file path to save the generated image locally */
            save_to_path?: string | null;
            /** Image size (e.g. 1024x1024, 1024x1792, 1792x1024) */
            size?: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly image_count: number;
            readonly images: readonly { readonly base64?: string; readonly revised_prompt?: string; readonly saved_path?: string; readonly url?: string; }[];
            readonly model: string;
        }>;

        /** `impact_analysis` - Who is affected if this symbol changes? Returns the direct and transitive dependents of target (callers by default; Forward lists what it depends on) up to max_depth hops, counted by package, with the top callers; at most max_nodes symbols are visited (500), truncated when the walk stopped early. For the tests to run after the change, affected_tests. */
        impactAnalysis(input: {
            /** Backward (default) lists what depends on target; Forward what target depends on; Both. */
            direction?: "Forward" | "Backward" | "Both";
            /** Most hops followed for the transitive impact, at least 1 (default 3). */
            max_depth?: number;
            /** Most symbols visited, at least 1 (default 500); truncated says when the walk stopped early. */
            max_nodes?: number;
            /** FQN of the symbol about to change. */
            target: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly by_package: Record<string, number>;
            readonly direct_impact: readonly string[];
            readonly target: string;
            readonly top_callers: readonly { readonly fqn: string; readonly kind: string; readonly signature?: string; readonly summary_short?: string; }[];
            readonly transitive_impact: readonly string[];
            readonly truncated: boolean;
        }>;

        /** `incremental_reindex` - Reindex only files changed since a prior commit or from an explicit list. Cost is proportional to the changed files, not the repository: one file of 2 000 lines reindexes in under 2 s. */
        incrementalReindex(input: {
            /** Virtual paths of the files to reindex; omit them to take the files changed between from_commit and to_commit. */
            changed_files?: readonly string[];
            /** Commit the diff starts from when changed_files is omitted. */
            from_commit?: string | null;
            /** Virtual path of the indexed root. */
            root_path: string;
            /** Commit the diff ends at (default HEAD). */
            to_commit?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly cache: string;
            readonly edge_count: number;
            readonly elapsed: string;
            readonly embedding_stats?: { readonly dimensions: number; readonly elapsed: string; readonly model: string; readonly nodes_embedded: number; readonly nodes_skipped: number; readonly provider: string; };
            readonly errors: readonly string[];
            readonly file_count: number;
            readonly filter_stats: { readonly excluded_by_exclude_set: number; readonly excluded_by_gitignore: number; readonly excluded_by_language: number; readonly excluded_by_policy: number; readonly excluded_by_policy_paths: readonly string[]; readonly excluded_by_suffix: number; readonly physical_entries_probe: number; readonly physical_root: string; readonly total_enumerated: number; readonly vfs_file_entries_yielded: number; };
            readonly index_id: string;
            readonly node_count: number;
            readonly reindexed_file_count: number;
            readonly statement_count: number;
        }>;

        /** `index_codebase` - Scan the codebase and build the full RaggableTree index, reusing the one saved by an earlier session when the host wires the cache. */
        indexCodebase(input: {
            /** Embedding model to record when the host's provider does not name its own (default text-embedding-3-small). */
            embedding_model?: string;
            /** Ask the LLM for a summary of each symbol while indexing (slow). */
            enrich_with_llm?: boolean;
            /** Folder names skipped (default: node_modules, dist, .git, bin, obj). */
            exclude?: readonly string[];
            /** Languages indexed (csharp, typescript, python...); empty indexes every supported language. */
            languages?: readonly string[];
            /** How many files are parsed at once; 0 (default) uses one per processor. */
            max_parallelism?: number;
            /** Skip the files git ignores (.gitignore, .git/info/exclude). */
            respect_gitignore?: boolean;
            /** Name substituted for the root path as the prefix of every FQN; empty keeps the path. */
            root_alias?: string;
            /** Virtual path of the root to index (a mounted folder). */
            root_path: string;
            /** Reload the index saved by an earlier call when the host wires the cache; false rebuilds from scratch. */
            use_cache?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly cache: string;
            readonly edge_count: number;
            readonly elapsed: string;
            readonly embedding_stats?: { readonly dimensions: number; readonly elapsed: string; readonly model: string; readonly nodes_embedded: number; readonly nodes_skipped: number; readonly provider: string; };
            readonly errors: readonly string[];
            readonly file_count: number;
            readonly filter_stats: { readonly excluded_by_exclude_set: number; readonly excluded_by_gitignore: number; readonly excluded_by_language: number; readonly excluded_by_policy: number; readonly excluded_by_policy_paths: readonly string[]; readonly excluded_by_suffix: number; readonly physical_entries_probe: number; readonly physical_root: string; readonly total_enumerated: number; readonly vfs_file_entries_yielded: number; };
            readonly index_id: string;
            readonly node_count: number;
            readonly reindexed_file_count: number;
            readonly statement_count: number;
        }>;

        /** `index_status` - List every virtual root currently indexed in the RaggableTree store. */
        indexStatus(input?: Record<string, never>, ctx?: ExecutionContext): Promise<{
            readonly dirty_count: number;
            readonly dirty_paths: readonly string[];
            readonly roots: readonly { readonly edge_count: number; readonly indexed_at: string; readonly language_summary?: string; readonly node_count: number; readonly virtual_root: string; }[];
        }>;

        /** `is_path_indexed` - Check whether a virtual path is covered by any indexed root (longest match wins). */
        isPathIndexed(input: {
            /** Virtual path of the file or folder to check. */
            virtual_path: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly indexed: boolean;
            readonly indexed_at?: string;
            readonly root_parent?: string;
        }>;

        /** `janusgraph_query` - Execute Gremlin traversals on JanusGraph databases */
        janusgraphQuery(input: {
            /** Parameter bindings for the traversal as key-value pairs */
            bindings?: Record<string, unknown> | null;
            /** Gremlin WebSocket endpoint URI */
            gremlin_endpoint: string;
            /** Maximum number of results to return, at least 1 (default 1000) */
            max_results?: number;
            /** Timeout in milliseconds for traversal execution */
            timeout_ms?: number;
            /** Gremlin traversal string to execute */
            traversal: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly execution_time_ms: number;
            readonly result_count: number;
            readonly result_type: string;
            readonly results?: readonly Record<string, unknown>[];
        }>;

        /** `json_tool` - JSON manipulation tool supporting parse, query, and format operations. */
        jsonTool(input: {
            /** The JSON string to process */
            input: string;
            /** The operation to perform: parse, query, or format */
            operation: "Parse" | "Query" | "Format";
            /** Dot-notation path for query operation (e.g., 'data.items[0].name') */
            query?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly formatted?: string;
            readonly info?: Record<string, unknown>;
            readonly length?: number;
            readonly parsed?: boolean;
            readonly query?: string;
            readonly type?: string;
            readonly value?: unknown;
        }>;

        /** `list_mounts` - Lists all available file system mounts with their virtual paths and access rights. */
        listMounts(input?: Record<string, never>, ctx?: ExecutionContext): Promise<{
            readonly mounts: readonly { readonly access: string; readonly overrides: readonly { readonly access: string; readonly virtual_path: string; }[]; readonly virtual_path: string; }[];
            readonly success: boolean;
        }>;

        /** `local_embed_text` - Generate embeddings for one or more texts using the on-device BGE-micro-v2 model. */
        localEmbedText(input: {
            /** Texts to embed. One vector is returned per entry, in the same order. */
            inputs: readonly string[];
            /** Optional model alias (e.g. "bge-micro-v2"). Ignored when the host has a single local model registered. */
            model?: string | null;
            /** Hint for the desired vector dimensionality. Honoured only if the underlying model supports projection / truncation. Otherwise ignored and the model's native dimension is returned. */
            requested_dimensions?: number | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly dimensions: number;
            readonly embeddings: readonly (readonly number[])[];
            readonly model: string;
            readonly truncated_count: number;
        }>;

        /** `mariadb_query` - Execute SQL queries on MariaDB databases */
        mariadbQuery(input: {
            /** Database connection string */
            connection_string: string;
            /** Maximum number of rows to return for SELECT queries, at least 1 and at most 100000 on a SELECT (default 1000); truncated tells whether rows were left out */
            max_rows?: number;
            /** Optional named parameters for parameterized queries (e.g. {"active": true}) */
            parameters?: Record<string, unknown> | null;
            /** ADO.NET provider name: Microsoft.Data.SqlClient, Npgsql, MySqlConnector, or Microsoft.Data.Sqlite */
            provider_name: string;
            /** SQL query to execute */
            query: string;
            /** Type of query: Select (returns rows), Execute (returns affected rows count), or Scalar (returns single value) */
            query_type?: "Select" | "Execute" | "Scalar";
            /** Query timeout in seconds, at least 1 (default 30) */
            timeout_seconds?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly affected_rows?: number;
            readonly column_count?: number;
            readonly columns?: readonly string[];
            readonly execution_time_ms: number;
            readonly provider_name: string;
            readonly query_type: string;
            readonly row_count?: number;
            readonly rows?: readonly Record<string, unknown>[];
            readonly scalar_result?: unknown;
            readonly truncated?: boolean;
        }>;

        /** `mdx_search` - Perform semantic search within Markdown (.md, .mdx) files using RAG embeddings. Strips frontmatter and JSX before searching. */
        mdxSearch(input: {
            /** Maximum chunk size in characters (default: 500) */
            chunk_size?: number;
            /** File or directory path to search within */
            path: string;
            /** Semantic search query */
            query: string;
            /** Minimum similarity threshold 0-1 (default: 0.3) */
            threshold?: number;
            /** Number of top results to return (default: 5) */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly files_processed: number;
            readonly query: string;
            readonly result_count: number;
            readonly results: readonly { readonly approximate_line: number; readonly chunk_index: number; readonly content: string; readonly score: number; readonly source_file: string; }[];
            readonly total_chunks: number;
        }>;

        /** `memory_store` - List, add, replace, delete, and get typed memory entries (user/project/feedback/reference). add returns the entry's id; every entry carries created_at; replace retires a stale fact in place, keeping its id; list takes newest_first. */
        memoryStore(input?: {
            /** Category of the entry for add, filter for list (user / project / feedback / reference); add defaults to user, list to every category. */
            category?: string | null;
            /** The fact to keep, for add and replace. */
            content?: string | null;
            /** Entry id for get, replace and delete: what add returned. */
            id?: number;
            /** For list: true orders the entries newest first (created_at descending, then id descending); false, the default, keeps the order they were added in. */
            newest_first?: boolean;
            /** Operation: list (entries, each with id, category, content and created_at), add (returns the new id), replace (retires a stale fact in place: same id and category, new content and created_at), delete, get. */
            operation?: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly entries?: readonly unknown[];
            readonly entry?: unknown;
            readonly error?: string;
            readonly id?: number;
            readonly success: boolean;
        }>;

        /** `mongodb_query` - Execute operations on MongoDB databases (Find, Aggregate, CRUD) */
        mongodbQuery(input: {
            /** Collection name to operate on */
            collection: string;
            /** MongoDB connection string */
            connection_string: string;
            /** Database name to operate on */
            database: string;
            /** JSON document to insert for InsertOne operations */
            document?: string | null;
            /** JSON filter document for Find/Update/Delete/Count/Distinct operations */
            filter?: string | null;
            /** Maximum number of documents to return for Find, at least 1 (default 100) */
            limit?: number;
            /** Operation to perform: Find, Aggregate, InsertOne, UpdateOne, DeleteOne, Count, Distinct */
            operation: "Find" | "Aggregate" | "InsertOne" | "UpdateOne" | "DeleteOne" | "Count" | "Distinct";
            /** JSON array of pipeline stages for Aggregate operations */
            pipeline?: string | null;
            /** JSON projection document for Find operations */
            projection?: string | null;
            /** Number of documents to skip for Find, at least 0 (default 0) */
            skip?: number;
            /** JSON sort document for Find operations */
            sort?: string | null;
            /** JSON update document for UpdateOne operations */
            update?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly distinct_values?: readonly string[];
            readonly document_count: number;
            readonly documents?: readonly string[];
            readonly execution_time_ms: number;
            readonly inserted_id?: string;
            readonly matched_count: number;
            readonly modified_count: number;
            readonly operation: string;
        }>;

        /** `mongodb_schema` - Inspect MongoDB database schema by sampling documents */
        mongodbSchema(input: {
            /** Optional collection name to inspect (if omitted, inspects all collections) */
            collection?: string | null;
            /** MongoDB connection string */
            connection_string: string;
            /** Database name to inspect */
            database: string;
            /** Number of documents to sample for schema inference (default 100) */
            sample_size?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly collections: readonly { readonly document_count: number; readonly indexes: readonly { readonly is_sparse: boolean; readonly is_unique: boolean; readonly keys: Record<string, number>; readonly name: string; }[]; readonly inferred_fields: readonly { readonly bson_type: string; readonly frequency: number; readonly is_indexed: boolean; readonly name: string; readonly sample_values: readonly string[]; }[]; readonly name: string; }[];
            readonly database_name: string;
        }>;

        /** `mysql_query` - Execute SQL queries on MySQL databases */
        mysqlQuery(input: {
            /** Database connection string */
            connection_string: string;
            /** Maximum number of rows to return for SELECT queries, at least 1 and at most 100000 on a SELECT (default 1000); truncated tells whether rows were left out */
            max_rows?: number;
            /** Optional named parameters for parameterized queries (e.g. {"active": true}) */
            parameters?: Record<string, unknown> | null;
            /** ADO.NET provider name: Microsoft.Data.SqlClient, Npgsql, MySqlConnector, or Microsoft.Data.Sqlite */
            provider_name: string;
            /** SQL query to execute */
            query: string;
            /** Type of query: Select (returns rows), Execute (returns affected rows count), or Scalar (returns single value) */
            query_type?: "Select" | "Execute" | "Scalar";
            /** Query timeout in seconds, at least 1 (default 30) */
            timeout_seconds?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly affected_rows?: number;
            readonly column_count?: number;
            readonly columns?: readonly string[];
            readonly execution_time_ms: number;
            readonly provider_name: string;
            readonly query_type: string;
            readonly row_count?: number;
            readonly rows?: readonly Record<string, unknown>[];
            readonly scalar_result?: unknown;
            readonly truncated?: boolean;
        }>;

        /** `node_ensure` - Applies one idempotent intent operation on one file: ensure_using / ensure_import (name, plus module for TypeScript or JavaScript) adds the using or import line in its place only when absent; ensure_field / ensure_member (selector of the type, text) adds a field, property or method next to its peers only when no member of that name exists. On Markdown: ensure_section (name = heading path, optional level) creates the missing headings; insert_under_heading (selector, text) appends at the end of a section; replace_mermaid (selector, index 0-based, text) replaces the body of the n-th mermaid fence of a section. Calling it again changes nothing and writes nothing: applied is false and range is the existing line or member. The insert is refused when it introduces a parse error that was not there before, the file is then untouched. */
        nodeEnsure(input: {
            /** 0-based index of the mermaid fence to replace in the section (replace_mermaid). */
            index?: number | null;
            /** Heading level of the section to create (ensure_section); the parent's plus one when omitted. */
            level?: number | null;
            /** The module an import comes from, for TypeScript or JavaScript (ensure_import). */
            module?: string | null;
            /** The namespace or module to import (ensure_using, ensure_import), or the heading path to create (ensure_section). */
            name?: string | null;
            /** The intent operation. */
            op: "ensure_using" | "ensure_import" | "ensure_field" | "ensure_member" | "ensure_section" | "insert_under_heading" | "replace_mermaid";
            /** Path of the file to edit, absolute under a mounted root or relative to the working root. */
            path: string;
            /** Selector of the type (ensure_field, ensure_member) or of the Markdown section (insert_under_heading, replace_mermaid), as node_outline lists it. */
            selector?: string | null;
            /** The member to add (ensure_field, ensure_member), the text to append (insert_under_heading) or the new fence body (replace_mermaid). */
            text?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly applied: boolean;
            readonly new_hash: string;
            readonly range: { readonly end_byte: number; readonly end_line: number; readonly start_byte: number; readonly start_line: number; };
        }>;

        /** `node_insert` - Inserts text relative to an anchor node: position 'inside' appends to a type or namespace body (after the last member of an indented or end-closed body; an enum member or a JSON pair gets its separating comma) or to the end of a Markdown section, 'before' puts it above the anchor's leading comments and attributes, 'after' below the anchor. There is no expected_hash: no anchor hash is required for before/after, the anchor is only a location. The text is re-indented line by line to the siblings' indentation (tabs or spaces as the file does); the insert is refused when it introduces a parse error that was not there before, the file is then untouched. */
        nodeInsert(input: {
            /** Path of the file to edit, absolute under a mounted root or relative to the working root. */
            path: string;
            /** Where the text goes relative to the anchor: inside its body, before it or after it. */
            position: "inside" | "before" | "after";
            /** Selector of the anchor node, as node_outline lists it: Ns.Type.Member(paramTypes), Section/Sub for Markdown, or @ts:<node-path>. */
            selector: string;
            /** The text to insert; re-indented to the siblings' indentation. */
            text: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly new_hash: string;
            readonly range: { readonly end_byte: number; readonly end_line: number; readonly start_byte: number; readonly start_line: number; };
        }>;

        /** `node_outline` - Outline of a file's members. */
        nodeOutline(input: {
            /** Path of the file to outline, absolute under a mounted root or relative to the working root. */
            path: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly members: readonly { readonly end_byte: number; readonly end_line: number; readonly kind: string; readonly selector: string; readonly start_byte: number; readonly start_line: number; }[];
        }>;

        /** `node_read` - What is the text of this member? Reads one member of a source file by selector (Ns.Type.Member(paramTypes)) or one section of a Markdown file and returns its text uncut, with its leading comments and attributes, its line range and its SHA-256 for node_replace. To list the selectors of a file, node_outline; for a whole file, file_read. */
        nodeRead(input: {
            /** Path of the file holding the member, absolute under a mounted root or relative to the working root. */
            path: string;
            /** Member to read. Readable form: Ns.Type.Member(paramTypes), e.g. Demo.Calc.Add(int). Markdown form: Section/Sub; sibling headings of the same name take a 1-based ordinal, e.g. Section/Notes[2]. Fallback form: @ts:<node-path>, the tree-sitter path root/<index>/<kind>/... returned when a readable selector is ambiguous. */
            selector: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly end_byte: number;
            readonly end_line: number;
            readonly kind: string;
            readonly path: string;
            readonly selector: string;
            readonly sha256: string;
            readonly start_byte: number;
            readonly start_line: number;
            readonly text: string;
        }>;

        /** `node_replace` - Replaces one node of a file by selector and expected SHA-256 (from node_read): refused when the hash is stale or when the replacement introduces a parse error that was not there before; the file is then untouched. The replaced span includes the node's leading comments and attributes, so a replacement that omits them removes them; a Markdown section replaces its sub-sections too. Line endings are normalised to the file's. */
        nodeReplace(input: {
            /** SHA-256 of the node's current text, as node_read returned it; the replacement is refused when it is stale. */
            expected_hash: string;
            /** Path of the file to edit, absolute under a mounted root or relative to the working root. */
            path: string;
            /** Selector of the node to replace, as node_outline lists it: Ns.Type.Member(paramTypes), Section/Sub for Markdown, or @ts:<node-path>. */
            selector: string;
            /** The replacement text of the whole node, its leading comments and attributes included. */
            text: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly new_hash: string;
            readonly range: { readonly end_byte: number; readonly end_line: number; readonly start_byte: number; readonly start_line: number; };
        }>;

        /** `package_summary` - What is in this package? Returns the file and symbol counts of one package by FQN (an L1_Package entry of codebase_map), its entry points, its public exports and the indexed packages it depends on, at most max_exports exports (50), truncated when the list was cut. dependencies holds indexed packages only. include_external adds the import targets that resolve to no indexed module, as dependency_graph names them (ext::dotnet::…; for TypeScript ext::npm:: and the module specifier as written, such as lodash/fp, node:fs or a sibling workspace package imported by name): not package ids. For package ids and versions, include_declared: what the csproj PackageReference items or the package.json dependency groups declare, as written (MSBuild not evaluated: no Condition, no imported file), each with the FQN of the indexed package of that name in the same ecosystem when exactly one matches. For the dependency edges between packages, dependency_graph. */
        packageSummary(input: {
            /** FQN of the package (an entry of codebase_map at L1_Package). */
            fqn: string;
            /** Also return declared_dependencies: the packages the manifest declares (PackageReference of a csproj, dependency groups of a package.json), name and version as written. Read from the file, never resolved or fetched; MSBuild is not evaluated (no Condition, no imported file). */
            include_declared?: boolean;
            /** Return the packages this one depends on. */
            include_dependencies?: boolean;
            /** Also return external_dependencies: the import targets that resolve to no indexed module, as dependency_graph names them (ext::dotnet::…; for TypeScript ext::npm:: and the module specifier as written, a sibling workspace package imported by name included). Not package ids: for those, include_declared. */
            include_external?: boolean;
            /** Return the public exports of the package. */
            include_public_exports?: boolean;
            /** Most exports returned, at least 1 (default 50); truncated says when more exist. */
            max_exports?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly declared_dependencies: readonly { readonly fqn?: string; readonly group?: string; readonly name: string; readonly version?: string; }[];
            readonly declared_note?: string;
            readonly dependencies: readonly string[];
            readonly entry_points: readonly string[];
            readonly external_dependencies: readonly string[];
            readonly file_count: number;
            readonly fqn: string;
            readonly name?: string;
            readonly public_exports: readonly string[];
            readonly summary_short?: string;
            readonly symbol_count: number;
            readonly truncated: boolean;
        }>;

        /** `pdf_reader` - Extract text content from PDF files. Supports page range selection. */
        pdfReader(input: {
            /** Optional page range (e.g., '1-5', '1,3,5', '2-'). Default: all pages. */
            page_range?: string | null;
            /** The file path of the PDF to read */
            path: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly content: string;
            readonly page_range: string;
            readonly pages: readonly { readonly height: number; readonly page_number: number; readonly text: string; readonly width: number; }[];
            readonly pages_read: number;
            readonly total_pages: number;
        }>;

        /** `pdf_search` - Perform semantic search within PDF documents using RAG embeddings. */
        pdfSearch(input: {
            /** Chunk size in characters for text splitting */
            chunk_size?: number;
            /** Optional page range (e.g., '1-5', '1,3,5', '2-'). Default: all pages. */
            page_range?: string | null;
            /** Path to a PDF file or a directory of PDFs */
            path: string;
            /** The semantic search query */
            query: string;
            /** Minimum cosine similarity threshold (0.0 to 1.0) */
            threshold?: number;
            /** Maximum number of results to return */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly files_processed: number;
            readonly query: string;
            readonly result_count: number;
            readonly results: readonly { readonly chunk_index: number; readonly content: string; readonly page_number: number; readonly score: number; readonly source_file: string; }[];
            readonly total_chunks: number;
            readonly total_pages: number;
        }>;

        /** `post_message` - Fire-and-forget a message to a mailbox (agent://, crew://, topic://, or client://). */
        postMessage(input: {
            /** Optional metadata key/value pairs, copied into the envelope the recipient reads */
            metadata?: Record<string, string> | null;
            /** JSON payload */
            payload?: unknown;
            /** Mailbox URI (agent://, crew://, topic://, or client:// for an external client) */
            target_mailbox: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly message_id: string;
            readonly posted_at: string;
        }>;

        /** `postgres_query` - Execute SQL queries on PostgreSQL databases */
        postgresQuery(input: {
            /** Database connection string */
            connection_string: string;
            /** Maximum number of rows to return for SELECT queries, at least 1 and at most 100000 on a SELECT (default 1000); truncated tells whether rows were left out */
            max_rows?: number;
            /** Optional named parameters for parameterized queries (e.g. {"active": true}) */
            parameters?: Record<string, unknown> | null;
            /** ADO.NET provider name: Microsoft.Data.SqlClient, Npgsql, MySqlConnector, or Microsoft.Data.Sqlite */
            provider_name: string;
            /** SQL query to execute */
            query: string;
            /** Type of query: Select (returns rows), Execute (returns affected rows count), or Scalar (returns single value) */
            query_type?: "Select" | "Execute" | "Scalar";
            /** Query timeout in seconds, at least 1 (default 30) */
            timeout_seconds?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly affected_rows?: number;
            readonly column_count?: number;
            readonly columns?: readonly string[];
            readonly execution_time_ms: number;
            readonly provider_name: string;
            readonly query_type: string;
            readonly row_count?: number;
            readonly rows?: readonly Record<string, unknown>[];
            readonly scalar_result?: unknown;
            readonly truncated?: boolean;
        }>;

        /** `progress_report` - Report the progress of a long-running scripted operation (label, step/total or percent, message). */
        progressReport(input: {
            /** true ends the operation and releases its slot. */
            done?: boolean;
            /** Headline of the running operation. */
            label: string;
            /** Current phase, one line. */
            message?: string | null;
            /** Completion ratio in [0, 100], when the operation can measure one. */
            percent?: number | null;
            /** Current step, 1-based, for a step-wise operation. */
            step?: number | null;
            /** Total step count, when known. */
            total?: number | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly acknowledged: boolean;
        }>;

        /** `publish_event` - Publish an event on a topic (broadcast 1→N). Optional crew scope and metadata. */
        publishEvent(input: {
            /** Cache key when retain_as_last_value is true */
            last_value_key?: string | null;
            /** Optional metadata key/value pairs */
            metadata?: Record<string, string> | null;
            /** JSON payload to publish */
            payload?: unknown;
            /** Retain the message in the LastValueCache (requires last_value_key) */
            retain_as_last_value?: boolean;
            /** Crew scope. Omit for global broadcast. */
            target_crew_id?: string | null;
            /** Topic name (must not start with _system.) */
            topic: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly event_id: string;
            readonly published_at: string;
        }>;

        /** `rag_eval` - Evaluate a RAG knowledge collection against a golden dataset (YAML): recall@k, precision@k, MRR, groundedness and answer-relevance (judge mode labelled: llm or heuristic). Writes markdown/JSON reports and returns the aggregate summary. */
        ragEval(input: {
            /** Collection to evaluate (default: the dataset's collection; for a dataset without corpus, the configured default collection; else 'rag-eval-{dataset name}') */
            collection?: string | null;
            /** Comma-separated profiles to compare (e.g. 'fast,balanced,quality'); overrides 'profile' */
            compare?: string | null;
            /** Virtual path of the golden dataset YAML (e.g. '/workspace/examples/rag/eval/golden.yaml') */
            dataset: string;
            /** Metric cutoff for recall@k / precision@k, at least 1 (default: 5) */
            k?: number;
            /** Profile to evaluate (default: 'default') */
            profile?: string | null;
            /** Force a full corpus reindex before evaluating (required after an embedding model change) */
            reindex?: boolean;
            /** Judge generation with the configured LLM (falls back to the deterministic heuristic, always labelled) */
            use_llm_judge?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly cases: readonly { readonly case_id: string; readonly profile: string; readonly recall_at_k?: number; readonly reciprocal_rank?: number; }[];
            readonly metrics: readonly { readonly answer_relevance?: number; readonly groundedness?: number; readonly judge: string; readonly k: number; readonly mrr?: number; readonly precision_at_k?: number; readonly profile: string; readonly recall_at_k?: number; }[];
            readonly reports: readonly string[];
        }>;

        /** `rag_ingest` - Makes documents searchable by rag_search: ingests the sources (virtual file paths, glob patterns, http(s) addresses) into a named collection, chunked and embedded. Incremental: a source unchanged since its last ingestion costs nothing, unless reindex is true. Returns a report: sources added, unchanged, re-ingested and pruned, chunks created and embedded. */
        ragIngest(input: {
            /** Optional chunking strategy name (recursive, sentence, structural, semantic); pipeline default when omitted */
            chunking_strategy?: string;
            /** Target collection in the document store */
            collection: string;
            /** Delete the chunks and manifest entries of previously ingested sources absent from 'sources' */
            prune?: boolean;
            /** Force a full reindex of the collection (required after an embedding model change) */
            reindex?: boolean;
            /** File paths, glob patterns or http(s) addresses to ingest (e.g. '/workspace/docs/**\/*.md') */
            sources: readonly string[];
        }, ctx?: ExecutionContext): Promise<unknown>;

        /** `rag_search` - What do the ingested documents say about this? Searches the knowledge collections rag_ingest filled (documents, pages, notes) and returns an answer grounded in the top_k most relevant chunks (3), with their citations. For the code of the workspace, codebase_search, grep and file_read; rag_search knows only what was ingested. */
        ragSearch(input: {
            /** Collection to search, as rag_ingest named it (default: the configured default collection) */
            collection?: string | null;
            /** The question to search for in knowledge bases */
            question: string;
            /** Number of relevant chunks to retrieve, at least 1 (default: 3) */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly answer: string;
            readonly citations: readonly { readonly chunk_id: string; readonly content?: string; readonly document_id?: string; readonly end_offset: number; readonly marker: number; readonly score: number; readonly snippet?: string; readonly source_id: string; readonly start_offset: number; }[];
        }>;

        /** `receive_message` - Pull the next message from a mailbox (default: current agent). Only mailboxes of the calling crew are readable — reading is destructive, and a mailbox belongs to its owner. Requires exactly one of timeout_ms / wait_forever. */
        receiveMessage(input?: {
            /** Optional mailbox URI, restricted to the calling crew's own mailboxes (agent:// or crew:// of this crew). Defaults to the calling agent's mailbox. */
            mailbox?: string | null;
            /** Wait timeout in ms (mutually exclusive with wait_forever) */
            timeout_ms?: number | null;
            /** Wait indefinitely (mutually exclusive with timeout_ms) */
            wait_forever?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly message?: { readonly correlation_id?: string; readonly message_id: string; readonly metadata: Record<string, string>; readonly payload?: unknown; readonly published_at: string; readonly source_agent_id?: string; readonly source_crew_id: string; readonly topic: string; };
            readonly timed_out: boolean;
        }>;

        /** `relational_database_query` - Execute SQL queries on relational databases (SQL Server, PostgreSQL, MySQL, MariaDB, SQLite) */
        relationalDatabaseQuery(input: {
            /** Database connection string */
            connection_string: string;
            /** Maximum number of rows to return for SELECT queries, at least 1 and at most 100000 on a SELECT (default 1000); truncated tells whether rows were left out */
            max_rows?: number;
            /** Optional named parameters for parameterized queries (e.g. {"active": true}) */
            parameters?: Record<string, unknown> | null;
            /** ADO.NET provider name: Microsoft.Data.SqlClient, Npgsql, MySqlConnector, or Microsoft.Data.Sqlite */
            provider_name: string;
            /** SQL query to execute */
            query: string;
            /** Type of query: Select (returns rows), Execute (returns affected rows count), or Scalar (returns single value) */
            query_type?: "Select" | "Execute" | "Scalar";
            /** Query timeout in seconds, at least 1 (default 30) */
            timeout_seconds?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly affected_rows?: number;
            readonly column_count?: number;
            readonly columns?: readonly string[];
            readonly execution_time_ms: number;
            readonly provider_name: string;
            readonly query_type: string;
            readonly row_count?: number;
            readonly rows?: readonly Record<string, unknown>[];
            readonly scalar_result?: unknown;
            readonly truncated?: boolean;
        }>;

        /** `reply_to` - Reply to a pending request identified by correlation_id. */
        replyTo(input: {
            /** Correlation id from the original Send/request envelope */
            correlation_id: string;
            /** JSON payload to return */
            payload?: unknown;
        }, ctx?: ExecutionContext): Promise<{
            readonly replied_at: string;
        }>;

        /** `scrape_element` - Extract targeted elements from a web page using CSS selectors. Returns text, optional HTML, and attributes for matched elements. */
        scrapeElement(input: {
            /** CSS selector to find elements */
            css_selector: string;
            /** Include HTML attributes for each element */
            extract_attributes?: boolean;
            /** Include raw inner HTML for each element */
            include_html?: boolean;
            /** Maximum number of elements to return */
            max_elements?: number;
            /** The URL of the web page to scrape */
            url: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly css_selector: string;
            readonly element_count: number;
            readonly elements: readonly { readonly attributes?: Record<string, string>; readonly html?: string; readonly index: number; readonly text: string; }[];
            readonly returned_count: number;
            readonly url?: string;
        }>;

        /** `send_request` - Send a request to a mailbox and wait for a correlated reply (timeout_ms required). */
        sendRequest(input: {
            /** Optional metadata key/value pairs, copied into the envelope the responder reads */
            metadata?: Record<string, string> | null;
            /** JSON payload for the request */
            payload?: unknown;
            /** Mailbox URI of the responder */
            target_mailbox: string;
            /** Timeout in milliseconds. Must be strictly positive. Forever not allowed. */
            timeout_ms?: number | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly response_payload?: unknown;
        }>;

        /** `session_cost` - Report cumulative session cost in USD, token usage, and a per-model breakdown. */
        sessionCost(input?: Record<string, never>, ctx?: ExecutionContext): Promise<{
            readonly by_model: Record<string, string>;
            readonly total_calls: number;
            readonly total_cost_usd: string;
            readonly total_tokens: number;
        }>;

        /** `session_snip` - Immediately truncate the conversation to the head message plus the last retain_count turns, without analysis; a turn is a user request with the tool traces and the answer that follow it, so the cut never splits one. */
        sessionSnip(input?: {
            /** Number of recent turns to keep (default 3); a turn is a user request with the tool traces and the answer that follow it. */
            retain_count?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly kept_from: number;
            readonly removed_count: number;
            readonly retained_count: number;
        }>;

        /** `session_stats` - Report full session telemetry: message count, estimated tokens, cost, and call totals. */
        sessionStats(input?: Record<string, never>, ctx?: ExecutionContext): Promise<{
            readonly by_model: Record<string, string>;
            readonly by_model_tokens: readonly { readonly cache_read_tokens?: number; readonly cache_write_tokens?: number; readonly completion_tokens: number; readonly model: string; readonly prompt_tokens: number; readonly reasoning_tokens?: number; }[];
            readonly estimated_tokens: number;
            readonly message_count: number;
            readonly total_calls: number;
            readonly total_cost_usd: string;
            readonly total_tokens: number;
        }>;

        /** `session_store` - Read, write, append to, truncate, and annotate the current session conversation buffer and metadata; get_state reads one key or several (keys), set_state writes one (key, value) or several (values) and removes several (keys). */
        sessionStore(input?: {
            /** Content of the message append_message adds. */
            content?: string | null;
            /** State key for get_state / set_state. */
            key?: string | null;
            /** Several state keys: read in one call by get_state (the answer is values), removed in one call by set_state. */
            keys?: readonly string[] | null;
            /** New buffer contents for write_messages: {role, content, timestamp} each. */
            messages?: readonly unknown[] | null;
            /** Note text for append_note. */
            note?: string | null;
            /** What to do with the session. */
            operation?: "read_messages" | "write_messages" | "append_message" | "append_note" | "get_metadata" | "set_title" | "truncate" | "reset" | "get_state" | "set_state";
            /** Number of recent turns to keep for truncate (default 3); a turn is a user request with the tool traces and the answer that follow it. */
            retain_count?: number;
            /** Role of the message append_message adds: user, assistant, system or note. */
            role?: string | null;
            /** Timestamp of the message append_message adds, as write_messages takes it. */
            timestamp?: string | null;
            /** Title for set_title. */
            title?: string | null;
            /** State value for set_state; null removes the key. */
            value?: string | null;
            /** Several state entries for set_state, written in one call. */
            values?: Record<string, string> | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly messages?: readonly unknown[];
            readonly metadata?: unknown;
            readonly removed_count: number;
            readonly success: boolean;
            readonly value?: string;
            readonly values?: Record<string, string>;
        }>;

        /** `shell_command` - Runs a shell command in the working directory and returns its exit code, stdout and stderr, each cut at 10 000 characters keeping its head and its tail around a marker that counts what was left out; a cut run says stdout_truncated or stderr_truncated, gives the lengths in stdout_total_chars and stderr_total_chars (characters; a middle the session dropped and output_path does not hold is counted in bytes), and writes the output to output_path (at most 8 MiB of each stream, the marker saying when it is not whole), which file_read reads; a command the allowlist or blocklist refuses is not run. git runs status, log, diff and show only, with the options the tool adds so that the repository's configuration runs no program (pager, hooks, fsmonitor, signature verification, filter and diff drivers, lazy fetch, submodules); a %G format placeholder is refused on the command line and neutralised from the configuration (pretty.<name>, format.pretty), and an option that would undo the tool's own, written in full or abbreviated (status -v included), is refused. action run (default) waits up to timeout seconds; start_job starts it detached and returns a job_id, which job_status and job_tail read later in the same run. To read or search files, file_read, grep and glob cost less than cat and find. */
        shellCommand(input: {
            /** run (default): run the command and wait; start_job: start it detached, output to a log file; job_status: running or exit code of a job; job_tail: last lines of a job's log */
            action?: "run" | "start_job" | "job_status" | "job_tail";
            /** Shell command to execute; required by the run and start_job actions */
            command: string;
            /** Id returned by start_job, for job_status and job_tail */
            job_id?: string;
            /** Lines job_tail returns from the end of the log */
            tail_lines?: number;
            /** Timeout in seconds */
            timeout_seconds?: number;
            /** Virtual working directory for command execution, e.g. /workspace. Defaults to the working directory relative file paths resolve against (the agent's root, else /workspace); outside an agent root, a writing command that directory does not allow runs in the write directory (/output). */
            working_directory?: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly completed: boolean;
            readonly exit_code: number;
            readonly job_id: string;
            readonly output_path: string;
            readonly status: string;
            readonly stderr: string;
            readonly stderr_total_chars: number;
            readonly stderr_truncated: boolean;
            readonly stdout: string;
            readonly stdout_total_chars: number;
            readonly stdout_truncated: boolean;
            readonly tail: string;
        }>;

        /** `sqlserver_query` - Execute SQL queries on Microsoft SQL Server databases */
        sqlserverQuery(input: {
            /** Database connection string */
            connection_string: string;
            /** Maximum number of rows to return for SELECT queries, at least 1 and at most 100000 on a SELECT (default 1000); truncated tells whether rows were left out */
            max_rows?: number;
            /** Optional named parameters for parameterized queries (e.g. {"active": true}) */
            parameters?: Record<string, unknown> | null;
            /** ADO.NET provider name: Microsoft.Data.SqlClient, Npgsql, MySqlConnector, or Microsoft.Data.Sqlite */
            provider_name: string;
            /** SQL query to execute */
            query: string;
            /** Type of query: Select (returns rows), Execute (returns affected rows count), or Scalar (returns single value) */
            query_type?: "Select" | "Execute" | "Scalar";
            /** Query timeout in seconds, at least 1 (default 30) */
            timeout_seconds?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly affected_rows?: number;
            readonly column_count?: number;
            readonly columns?: readonly string[];
            readonly execution_time_ms: number;
            readonly provider_name: string;
            readonly query_type: string;
            readonly row_count?: number;
            readonly rows?: readonly Record<string, unknown>[];
            readonly scalar_result?: unknown;
            readonly truncated?: boolean;
        }>;

        /** `statement_query` - Query L4 statements by kind, parent FQN, or semantic similarity. */
        statementQuery(input?: {
            /** Statement kinds kept: If, For, While, Return, Throw, FunctionCall, MethodCall, Await, TryCatch, Assignment, VariableDecl... Empty keeps every kind. */
            kinds?: readonly string[];
            /** FQNs of the symbols whose statements are listed; empty scans every indexed symbol. */
            parent_fqns?: readonly string[];
            /** Words describing the statements wanted; ranks the hits by similarity. */
            semantic_query?: string | null;
            /** Most hits returned, at least 1 (default 50); truncated says when more exist. */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly hits: readonly { readonly condition?: string; readonly end_line?: number; readonly expression?: string; readonly kind: string; readonly parent_fqn: string; readonly score?: number; readonly start_line: number; readonly statement_id: string; }[];
            readonly truncated: boolean;
        }>;

        /** `structural_rewrite` - Rewrites every node a pattern or rule matches with its fix template, over the files of one language: a dry run by default, returning the per-file diff; dry_run false writes the files. A file whose rewrite no longer parses is refused alone; at most max_files files (500), truncated when cut. To preview the matches first, structural_search; for one replacement by text, edit_file. */
        structuralRewrite(input?: {
            /** true (default) returns the diffs without writing; false writes the files. */
            dry_run?: boolean;
            /** Replacement template; $NAME and $$$NAME are substituted by their captures. Required with pattern or rule; a rule_file carries its own. */
            fix?: string | null;
            /** Glob kept among the candidate files (**\/*.cs). */
            glob?: string | null;
            /** Language of the pattern and of the files rewritten (csharp, typescript, python...). Required with pattern or rule; a rule_file names its own. */
            language?: string;
            /** Most files scanned, at least 1 (default 500); truncated says when more were candidates. */
            max_files?: number;
            /** Virtual paths of the files or folders rewritten; empty takes the mounted roots. */
            paths?: readonly string[];
            /** Code pattern with $NAME / $$$NAME metavariables, as structural_search takes it. */
            pattern?: string | null;
            /** Structural rule object, as structural_search takes it. Give exactly one of pattern, rule or rule_file. */
            rule?: unknown;
            /** Virtual path of a YAML rule file (id, language, rule, fix) under a mounted root. */
            rule_file?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly files: readonly { readonly applied: number; readonly diff: string; readonly matches: number; readonly path: string; readonly refused_reason?: string; readonly skipped: readonly string[]; }[];
            readonly files_scanned: number;
            readonly truncated: boolean;
        }>;

        /** `structural_search` - Where does this code shape occur? Searches the files of one language (any tree-sitter grammar Orkeon loads, or Markdown) for a pattern parsed with that grammar: $NAME matches one node and captures its text, $$$NAME zero or more sibling nodes; a rule object or a YAML rule_file constrains the match further. Returns path, line, column, text, captures and the enclosing symbol of each match, at most max_results matches (100) over max_files files (500), truncated when cut. For a plain text, grep; to change the matches, structural_rewrite. */
        structuralSearch(input?: {
            /** Glob kept among the candidate files (**\/*.cs). */
            glob?: string | null;
            /** Language of the pattern and of the files searched (csharp, typescript, python, markdown...). Required with pattern or rule; a rule_file names its own. */
            language?: string;
            /** Most files scanned, at least 1 (default 500); truncated says when more were candidates. */
            max_files?: number;
            /** Most matches returned, at least 1 (default 100); truncated says when more exist. */
            max_results?: number;
            /** Virtual paths of the files or folders searched; empty searches the mounted roots. */
            paths?: readonly string[];
            /** Code pattern with $NAME / $$$NAME metavariables. Give exactly one of pattern, rule or rule_file. */
            pattern?: string | null;
            /** Structural rule object. Keys: kind, pattern, regex, field, inside, has, not, all, any, stopBy. Any other key is refused by name. */
            rule?: unknown;
            /** Virtual path of a YAML rule file (id, language, rule, message, severity, fix) under a mounted root. */
            rule_file?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly files_scanned: number;
            readonly matches: readonly { readonly captures: Record<string, string>; readonly column: number; readonly enclosing_symbol?: string; readonly line: number; readonly path: string; readonly text: string; }[];
            readonly truncated: boolean;
        }>;

        /** `sub_graph` - What surrounds these symbols? Expands the graph from the seeds (FQNs) along edge_kinds, Forward (what they call or extend) or Backward (who calls or extends them), up to depth hops and max_nodes nodes (100); truncated says when the expansion stopped early. For the whole graph at a scope, dependency_graph; for the paths between two symbols, flow_trace. */
        subGraph(input: {
            /** How many hops from the seeds, at least 1 (default 2). */
            depth?: number;
            /** Forward follows the edges from the seeds (what X calls, what X extends); Backward follows them into the seeds (who calls X, who extends X); Both. */
            direction?: "Forward" | "Backward" | "Both";
            /** Edge kinds to follow, by name: contains, calls, imports, inherits, extends, implements, tests, documents, project_depends, case-insensitively; inherits is extends and implements together. */
            edge_kinds?: readonly string[];
            /** Add a Mermaid flowchart of the nodes and edges (mermaid_flowchart), for a human reader; false by default: the data alone answers an agent. */
            include_mermaid?: boolean;
            /** Most nodes returned, at least 1 (default 100); truncated says when the expansion stopped before its depth. */
            max_nodes?: number;
            /** Keep only expanded nodes of these kinds, by name: file, project, namespace, type, member, doc_section, test. Empty keeps every node. */
            node_kinds?: readonly string[];
            /** FQNs (or node ids) to expand from; a hit of codebase_search is one. */
            seeds: readonly string[];
        }, ctx?: ExecutionContext): Promise<{
            readonly edges: readonly { readonly from: string; readonly kind: string; readonly to: string; }[];
            readonly mermaid_flowchart?: string;
            readonly nodes: readonly { readonly fqn: string; readonly is_seed: boolean; readonly kind: string; readonly level: string; readonly name: string; }[];
            readonly truncated: boolean;
        }>;

        /** `symbol_detail` - What is this symbol? Returns the signature, doc comment and body metrics of one symbol by FQN (a hit of codebase_search), and on expand its members (at most max_children, 50), callers, callees, statements and inheritance: what it extends and implements, and what derives from or implements it (derived_by, implemented_by), as FQNs. For the source text, node_read or symbol_source; for who is affected by changing it, impact_analysis. */
        symbolDetail(input: {
            /** What to expand, one name or several joined by commas: Members, Inheritance (extends, implements, derived_by, implemented_by), Callers, Callees, PublicExports, Statements, Decorators, ParentChain, All; None by default. */
            expand?: string;
            /** FQN of the symbol (a hit of codebase_search). */
            fqn: string;
            /** Return the body metrics (lines, cyclomatic complexity). */
            include_body_metrics?: boolean;
            /** Return the doc comment. */
            include_doc?: boolean;
            /** Return the signature. */
            include_signature?: boolean;
            /** Most members returned under Members, 1 to 200 (default 50); truncated says when more exist. */
            max_children?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly body?: { readonly await_count: number; readonly branch_count: number; readonly call_count: number; readonly closure_count: number; readonly cyclomatic_complexity: number; readonly early_return_count: number; readonly is_partial: boolean; readonly loop_count: number; readonly max_depth: number; readonly statement_count: number; readonly try_catch_count: number; };
            readonly derived_by: readonly string[];
            readonly doc_comment?: string;
            readonly extends: readonly string[];
            readonly fqn: string;
            readonly implemented_by: readonly string[];
            readonly implements: readonly string[];
            readonly kind?: string;
            readonly level?: string;
            readonly members: readonly { readonly fqn: string; readonly kind: string; readonly signature?: string; readonly summary_short?: string; }[];
            readonly name?: string;
            readonly signature?: string;
            readonly statements: readonly { readonly children: readonly Record<string, unknown>[]; readonly condition?: string; readonly depth: number; readonly embedding?: Record<string, unknown>; readonly end_line?: number; readonly expression: string; readonly id: string; readonly in_lambda: boolean; readonly in_loop: boolean; readonly kind: string; readonly parent_symbol_id: string; readonly receiver?: string; readonly references: readonly { readonly kind: string; readonly name: string; readonly resolved_id?: string; }[]; readonly start_line: number; }[];
            readonly summary_short?: string;
            readonly top_callees: readonly { readonly fqn: string; readonly kind: string; readonly signature?: string; readonly summary_short?: string; }[];
            readonly top_callers: readonly { readonly fqn: string; readonly kind: string; readonly signature?: string; readonly summary_short?: string; }[];
            readonly truncated: boolean;
        }>;

        /** `symbol_source` - Deterministic source citation for a symbol. Returns file path, lines, code, SHA-256, and stable flag. */
        symbolSource(input: {
            /** FQN of the symbol to cite. */
            fqn: string;
            /** Most lines returned, at least 1 (default 40); truncated says when the span is longer. */
            max_lines?: number;
            /** Span cited: SignatureOnly, SignatureAndDoc, SignatureAndBody (default), FullSpan, StatementSpan (with statement_id). */
            mode?: "SignatureOnly" | "SignatureAndDoc" | "SignatureAndBody" | "FullSpan" | "StatementSpan";
            /** Id of one statement (from statement_query) to cite under StatementSpan. */
            statement_id?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly end_line: number;
            readonly fqn: string;
            readonly language: string;
            readonly markdown_ready_block: string;
            readonly sha256: string;
            readonly short_sha: string;
            readonly source: string;
            readonly stable: boolean;
            readonly start_line: number;
            readonly truncated: boolean;
            readonly virtual_file_path: string;
        }>;

        /** `token_budget` - Return the current model's context window size, used tokens (split by kind: system, user, assistant, tool, other), and available budget. */
        tokenBudget(input?: Record<string, never>, ctx?: ExecutionContext): Promise<{
            readonly available_tokens: number;
            readonly context_window_tokens: number;
            readonly model: string;
            readonly used_tokens: number;
            readonly used_tokens_by_kind: { readonly assistant: number; readonly other: number; readonly system: number; readonly tool: number; readonly user: number; };
        }>;

        /** `txt_search` - Perform semantic search within plain text (.txt) files using RAG embeddings. */
        txtSearch(input: {
            /** Maximum chunk size in characters (default: 500) */
            chunk_size?: number;
            /** File or directory path to search within */
            path: string;
            /** Semantic search query */
            query: string;
            /** Minimum similarity threshold 0-1 (default: 0.3) */
            threshold?: number;
            /** Number of top results to return (default: 5) */
            top_k?: number;
        }, ctx?: ExecutionContext): Promise<{
            readonly files_processed: number;
            readonly query: string;
            readonly result_count: number;
            readonly results: readonly { readonly approximate_line: number; readonly chunk_index: number; readonly content: string; readonly score: number; readonly source_file: string; }[];
            readonly total_chunks: number;
        }>;

        /** `wait_for_event` - Wait for the next event on a topic. Requires exactly one of timeout_ms / wait_forever. */
        waitForEvent(input: {
            /** Optional metadata match constraints */
            metadata_match?: Record<string, string> | null;
            /** Wait timeout in ms (mutually exclusive with wait_forever) */
            timeout_ms?: number | null;
            /** Topic to wait on */
            topic: string;
            /** Wait indefinitely (mutually exclusive with timeout_ms) */
            wait_forever?: boolean;
        }, ctx?: ExecutionContext): Promise<{
            readonly message?: { readonly correlation_id?: string; readonly message_id: string; readonly metadata: Record<string, string>; readonly payload?: unknown; readonly published_at: string; readonly source_agent_id?: string; readonly source_crew_id: string; readonly topic: string; };
            readonly timed_out: boolean;
        }>;

        /** `web_scrape` - Scrape a web page. cached=false returns full text; cached=true chunks+embeds+stores the page in the RAG cache and returns only a short summary (use cache_search to retrieve chunks). */
        webScrape(input: {
            /** When true, chunk + embed + store in the RAG cache and return a short summary instead of full content. Query chunks back via cache_search. */
            cached?: boolean;
            /** Maximum chunk size in characters when cached=true (default 1500) */
            chunk_size?: number;
            /** Optional CSS/XPath selector to filter content */
            selector?: string | null;
            /** The URL of the web page to scrape */
            url: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly cached: boolean;
            readonly content: string;
            readonly content_length: number;
            readonly key_prefix: string;
            readonly selector_matched: boolean;
            readonly summary: string;
            readonly title: string;
            readonly total_chunks: number;
            readonly url?: string;
        }>;

        /** `web_search` - Search the web using the Tavily Search API. Returns relevant results with titles, URLs, content snippets, and scores. */
        webSearch(input: {
            /** Maximum number of results to return (default: 5) */
            max_results?: number;
            /** The search query text */
            query: string;
            /** Search depth: basic or advanced (default: basic) */
            search_depth?: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly query: string;
            readonly result_count: number;
            readonly results: readonly { readonly content: string; readonly score: number; readonly title: string; readonly url?: string; }[];
        }>;

        /** `xlsx_reader` - Read Excel (.xlsx) files and return structured data including sheets, rows, columns, and metadata. */
        xlsxReader(input: {
            /** Path to the .xlsx file to read */
            file_path: string;
            /** Whether to treat first row as header */
            has_header_row?: boolean;
            /** Whether to include workbook metadata */
            include_metadata?: boolean;
            /** Specific sheet to read (empty = all sheets) */
            sheet_name?: string;
        }, ctx?: ExecutionContext): Promise<{
            readonly metadata: Record<string, string>;
            readonly sheet_count: number;
            readonly sheet_names: readonly string[];
            readonly sheets: readonly { readonly column_count: number; readonly headers: readonly string[]; readonly name: string; readonly row_count: number; readonly rows: readonly (readonly string[])[]; }[];
        }>;

        /** `xlsx_writer` - Create or update Excel (.xlsx) files with structured data including multiple sheets, headers, and rows. */
        xlsxWriter(input: {
            /** Whether to append sheets to an existing file */
            append_to_existing?: boolean;
            /** Output file path for the .xlsx */
            file_path: string;
            /** Sheets to write (each with name, headers, rows) */
            sheets: readonly { readonly headers?: readonly string[]; readonly name: string; readonly rows?: readonly (readonly unknown[])[]; }[];
        }, ctx?: ExecutionContext): Promise<{
            readonly file_path: string;
            readonly file_size: number;
            readonly sheet_count: number;
            readonly success: boolean;
        }>;

        /** `xml_parser` - Parse XML data from files or strings with XPath query support. */
        xmlParser(input: {
            /** File path to an XML file, or an XML string */
            input: string;
            /** Operation to perform: Parse or Query */
            operation?: "Parse" | "Query";
            /** Optional XPath expression to query specific elements */
            xpath?: string | null;
        }, ctx?: ExecutionContext): Promise<{
            readonly attribute_count?: number;
            readonly attributes?: Record<string, unknown>;
            readonly child_count?: number;
            readonly children?: readonly { readonly attributes: Record<string, unknown>; readonly name: string; readonly value: string; }[];
            readonly declaration?: string;
            readonly match_count?: number;
            readonly matches?: readonly { readonly attributes: Record<string, unknown>; readonly name: string; readonly value: string; }[];
            readonly namespace?: string;
            readonly root_element?: string;
            readonly source?: string;
            readonly xpath?: string;
        }>;
    }
}

export { };
