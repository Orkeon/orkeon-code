// What the persisted behavior flags actually DO. Pure, no IO.
//
// `/effort`, `/fast`, `/passes` and `/proactive` are persisted settings; this
// module is the semantics half — the loop and the review crew are the consumption
// half.
//
// The governing constraint: an UNCONFIGURED session must behave exactly as it did
// before the flags existed. Every default below is therefore the value that was hard-coded at
// the call site (40 act iterations, one review pass, nothing dropped, no extra
// clause), so turning a flag on is the only thing that changes anything.
import { effortFlag } from "./messages.ts";
import { PROACTIVE_CLAUSE } from "./prompts.ts";

// ── /effort → the act() iteration ladder ─────────────────────────────────

export const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"] as const;
export type EffortLevel = (typeof EFFORT_LEVELS)[number];

/** Unset ⇒ `medium`, whose ladder rung IS the pre-B-9 hard-coded value. */
export const DEFAULT_EFFORT: EffortLevel = "medium";

/**
 * Iterations granted to `ctx.llm.act` per level.
 *
 * The ladder bounds the tool-calling loop. The level also reaches the
 * provider: `act({ effort })` and `AgentBuilder.effort()` turn its thinking on at that level (A-3).
 * Only a level `/effort` stored is forwarded (`providerEffort`): an unconfigured session sends none,
 * so it keeps the provider's own default and the 40 iterations it always had.
 *
 * `xhigh` and `max` are Anthropic's two levels above `high`; to a provider whose field does not know one the
 * runtime sends the highest level it knows below it, with a warning in its log. The ladder keeps climbing: a
 * turn that asks the model for its most thorough reasoning is also the one given the most room to act.
 */
export const EFFORT_MAX_ITERATIONS: Readonly<Record<EffortLevel, number>> = {
  low: 10,
  medium: 40,
  high: 80,
  xhigh: 120,
  max: 160,
};

export function isEffortLevel(raw: unknown): raw is EffortLevel {
  return EFFORT_LEVELS.includes(String(raw ?? "").trim().toLowerCase() as EffortLevel);
}

/** Normalise a stored value; anything unrecognised falls back to the default. */
export function resolveEffort(raw: unknown): EffortLevel {
  const v = String(raw ?? "").trim().toLowerCase();
  return isEffortLevel(v) ? (v as EffortLevel) : DEFAULT_EFFORT;
}

/** The level forwarded to the provider (`act({effort})`): a stored valid level; undefined when none is stored. */
export function providerEffort(raw: unknown): EffortLevel | undefined {
  const v = String(raw ?? "").trim().toLowerCase();
  return isEffortLevel(v) ? (v as EffortLevel) : undefined;
}

/** The act() iteration cap for a stored effort value. */
export function maxIterationsFor(raw: unknown): number {
  return EFFORT_MAX_ITERATIONS[resolveEffort(raw)];
}

// ── /passes → review rounds ──────────────────────────────────────────────

export const MIN_PASSES = 1;
export const MAX_PASSES = 5;
/** Unset ⇒ 1 — the single fan-out /review has always done. */
export const DEFAULT_PASSES = MIN_PASSES;

/** Clamp a stored pass count into 1..5; junk ⇒ the default. */
export function resolvePasses(raw: unknown): number {
  const n = Number(String(raw ?? "").trim());
  if (!Number.isInteger(n)) return DEFAULT_PASSES;
  return Math.min(MAX_PASSES, Math.max(MIN_PASSES, n));
}

// ── /fast → drop the advisory prompt blocks ──────────────────────────────

/**
 * The blocks `/fast` omits from the assembled prompt.
 *
 * Chosen as the two ADVISORY blocks — the ones that widen the model's context
 * without being required to answer the request — and they are also the two
 * largest: an attached skill is capped at 4 000 characters EACH (B-13) and the
 * memory block carries up to four categories of recalled notes.
 *
 * Everything else stays: the static header (identity, tool list, CLAUDE.md) is
 * the cache prefix and dropping it would cost more than it saves; preferences
 * and hooks are operator instructions; git context, history and the gauge are
 * the situation. Dropping those would change WHAT is answered, not how fast.
 *
 * Fast mode is a real degradation, so the loop logs it — a shorter answer with
 * no memory must never look like the model simply forgot.
 */
export const FAST_MODE_DROPPED_BLOCKS = ["skills", "memory"] as const;
export type DroppableBlock = (typeof FAST_MODE_DROPPED_BLOCKS)[number];

export function fastModeDrops(fast: boolean): readonly DroppableBlock[] {
  return fast ? FAST_MODE_DROPPED_BLOCKS : [];
}

// ── /proactive → the follow-up clause ────────────────────────────────────


export function proactiveSuffix(on: boolean): string {
  return on ? `\n\n${PROACTIVE_CLAUSE}` : "";
}

// ── the flag set the loop reads in one go ────────────────────────────────

export interface BehaviorFlags {
  effort: EffortLevel;
  /** The level the provider thinks at: the one /effort stored, null when it stored none (A-3). */
  thinking: EffortLevel | null;
  passes: number;
  fast: boolean;
  proactive: boolean;
  /** `/model` override for this turn; empty ⇒ the boot model (B-10). */
  model: string;
  /** `true` when the turn's `effort` input set the level over the session's `/effort`. */
  effortFromInput?: boolean;
}

/** The unconfigured session — the pre-B-9 behaviour, byte for byte. */
export const DEFAULT_BEHAVIOR_FLAGS: BehaviorFlags = {
  effort: DEFAULT_EFFORT,
  thinking: null,
  passes: DEFAULT_PASSES,
  fast: false,
  proactive: false,
  model: "",
};

/** Build the flag set from raw stored strings (all optional). */
export function resolveBehaviorFlags(raw: {
  effort?: unknown; passes?: unknown; fast?: unknown; proactive?: unknown; model?: unknown;
}): BehaviorFlags {
  return {
    effort: resolveEffort(raw?.effort),
    thinking: providerEffort(raw?.effort) ?? null,
    passes: resolvePasses(raw?.passes),
    fast: String(raw?.fast ?? "") === "true",
    proactive: String(raw?.proactive ?? "") === "true",
    model: String(raw?.model ?? "").trim(),
  };
}

/** The field of the main loop's input that names the effort of one turn, over the session's `/effort`. */
export const EFFORT_INPUT_KEY = "effort";

/** The flags of a turn whose input names an effort level: that level drives the iterations and the provider's
 *  thinking, over the stored one. An input that names no level (absent, not a string, an unknown word) changes
 *  nothing, as an `llmProfile` that names no profile does. */
export function withEffortInput(flags: BehaviorFlags, input: Readonly<Record<string, unknown>>): BehaviorFlags {
  const raw = input[EFFORT_INPUT_KEY];
  const level = typeof raw === "string" ? providerEffort(raw) : undefined;
  return level === undefined ? flags : { ...flags, effort: level, thinking: level, effortFromInput: true };
}

/** `level`, raised to `floor` when it is under it; a level or a floor that is none changes nothing. */
export function effortAtLeast(level: EffortLevel | null, floor: EffortLevel | undefined): EffortLevel | null {
  if (level === null || floor === undefined) return level;
  return EFFORT_LEVELS.indexOf(level) < EFFORT_LEVELS.indexOf(floor) ? floor : level;
}

/** The flags of a turn whose act the routing picked a thinking level for: the provider thinks at that level, unless it
 *  is above the one in place (what /effort stored, or the turn's `effort` input), which stays the highest. The
 *  iterations keep the level in place. No level picked changes nothing. */
export function withRoutedEffort(flags: BehaviorFlags, level: EffortLevel | null): BehaviorFlags {
  if (level === null) return flags;
  const above = flags.thinking !== null && EFFORT_LEVELS.indexOf(level) > EFFORT_LEVELS.indexOf(flags.thinking);
  return above ? flags : { ...flags, thinking: level };
}

/**
 * One line naming every flag that is NOT at its default, or "" when the session
 * is unconfigured. The loop logs it: a turn that behaves differently must say
 * which setting made it so, otherwise the effect reads as model variance.
 */
export function describeActiveFlags(flags: BehaviorFlags): string {
  const active: string[] = [];
  // A stored level, even `medium`, is named: it turns the provider's thinking on.
  if (flags.thinking !== null) {
    active.push(effortFlag(flags.effort, EFFORT_MAX_ITERATIONS[flags.effort], flags.thinking));
  }
  if (flags.passes !== DEFAULT_PASSES) active.push(`passes=${flags.passes}`);
  if (flags.fast) active.push(`fast=on (dropping ${FAST_MODE_DROPPED_BLOCKS.join(", ")})`);
  if (flags.proactive) active.push("proactive=on");
  if (flags.model) active.push(`model=${flags.model}`);
  return active.join(" · ");
}
