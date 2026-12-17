// The model of one /dev-learn run: what the crew proposes per axis, kept in
// `<work>/learn-<date>/proposals.json` for --accept and --refuse to read, and the lines
// those print. A decision applies nothing: it prints the change to make. Pure, no IO.
import { sha1Hex } from "../sha1.ts";
import { ORKEON_CODE_DESTINATIONS } from "./markers.ts";
import {
  acceptedHarness, acceptedNotAHarnessRule, acceptedNotAnOrkeonCodeChange, acceptedOrkeonCode, acceptedRepository,
  hasTheWrongShape, THE_TOP_LEVEL,
} from "./messages.ts";
import { firstLineOf } from "../error-text.ts";

export const LEARN_FOLDER_PATTERN: RegExp = /^learn-\d{4}-\d{2}-\d{2}$/;
export function learnFolderName(date: string): string {
  return `learn-${date}`;
}
export const PROPOSALS_JSON = "proposals.json";
export const PROPOSALS_MD = "PROPOSALS.md";

export type OwnerKind = "repository" | "orkeon-code" | "harness";
export type CheckKind = "test" | "analyzer" | "architecture-test" | "gate" | "rule";
/** removes: the motif takes a wrong line out of its owner and adds none. */
export type MotifStatus = "new" | "refines" | "replaces" | "removes";
export interface Motif {
  id: string;                 // motifId(axis, rows): 8 hex digits; 10 for both on a collision in one file (L3-Q09)
  title: string; topic: string; rows: string[]; batches: string[];
  preventiveLine: string; owner: { kind: OwnerKind; path: string };
  check: CheckKind; status: MotifStatus;
  linesRemoved: string[]; linesAdded: string[];
  novelty: string; keyTerm: string;
  /** What code found in the owner file (§ 2.4). */
  reconcile: string;
}
export interface DroppedMotif { title: string; filter: "recurrence" | "prevention" | "novelty"; reason: string }
export interface AxisProposal {
  axis: string; batches: number; gaps: number;
  shownRows: string[];        // the row ids handed to the model, in order
  hiddenRows: number;         // rows over the cap, not shown
  outcome: "proposed" | "no-motif" | "no-proposal" | "unchanged";
  reason?: string;            // no-proposal: the first problem; unchanged: the earlier folder
  motifs: Motif[]; dropped: DroppedMotif[];
}
export interface ProposalsFile {
  version: 1; date: string; work: string;
  read: { files: number; gaps: number; batches: number; treatedOrkeon: number; treatedHarness: number; refused: number };
  axes: AxisProposal[];
}

export function motifId(axis: string, rows: readonly string[]): string {
  return sha1Hex(`${axis}|${[...rows].sort().join(",")}`).slice(0, 8);
}

// ---- parsing: every field is checked, the first wrong one is named ----

type Obj = Record<string, unknown>;
class Shape extends Error {}
const fieldPath = (at: string, key: string): string => (at === "" ? key : `${at}.${key}`);

const OWNER_KINDS: readonly string[] = ["repository", "orkeon-code", "harness"];
const CHECK_KINDS: readonly string[] = ["test", "analyzer", "architecture-test", "gate", "rule"];
const STATUSES: readonly string[] = ["new", "refines", "replaces", "removes"];
const FILTERS: readonly string[] = ["recurrence", "prevention", "novelty"];
const OUTCOMES: readonly string[] = ["proposed", "no-motif", "no-proposal", "unchanged"];
const MOTIF_ID = /^[0-9a-f]{8}([0-9a-f]{2})?$/;
const READ_KEYS = ["files", "gaps", "batches", "treatedOrkeon", "treatedHarness", "refused"] as const;

function obj(v: unknown, at: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Shape(at);
  return v as Obj;
}
function str(o: Obj, key: string, at: string): string {
  const v = o[key];
  if (typeof v !== "string") throw new Shape(fieldPath(at, key));
  return v;
}
function count(o: Obj, key: string, at: string): number {
  const v = o[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new Shape(fieldPath(at, key));
  return v;
}
function strings(o: Obj, key: string, at: string): string[] {
  const v = o[key];
  if (!Array.isArray(v) || !v.every((x) => typeof x === "string")) throw new Shape(fieldPath(at, key));
  return [...v];
}
function oneOf<T extends string>(o: Obj, key: string, values: readonly string[], at: string): T {
  const v = str(o, key, at);
  if (!values.includes(v)) throw new Shape(fieldPath(at, key));
  return v as T;
}
function list<T>(o: Obj, key: string, at: string, item: (v: unknown, at: string) => T): T[] {
  const v = o[key];
  if (!Array.isArray(v)) throw new Shape(fieldPath(at, key));
  return v.map((x, i) => item(x, `${fieldPath(at, key)}[${i}]`));
}

function motifOf(v: unknown, at: string): Motif {
  const o = obj(v, at);
  const id = str(o, "id", at);
  if (!MOTIF_ID.test(id)) throw new Shape(`${at}.id`);
  const owner = obj(o.owner, `${at}.owner`);
  return {
    id, title: str(o, "title", at), topic: str(o, "topic", at),
    rows: strings(o, "rows", at), batches: strings(o, "batches", at),
    preventiveLine: str(o, "preventiveLine", at),
    owner: { kind: oneOf<OwnerKind>(owner, "kind", OWNER_KINDS, `${at}.owner`), path: str(owner, "path", `${at}.owner`) },
    check: oneOf<CheckKind>(o, "check", CHECK_KINDS, at), status: oneOf<MotifStatus>(o, "status", STATUSES, at),
    linesRemoved: strings(o, "linesRemoved", at), linesAdded: strings(o, "linesAdded", at),
    novelty: str(o, "novelty", at), keyTerm: str(o, "keyTerm", at), reconcile: str(o, "reconcile", at),
  };
}

function droppedOf(v: unknown, at: string): DroppedMotif {
  const o = obj(v, at);
  return { title: str(o, "title", at), filter: oneOf<DroppedMotif["filter"]>(o, "filter", FILTERS, at), reason: str(o, "reason", at) };
}

function axisOf(v: unknown, at: string): AxisProposal {
  const o = obj(v, at);
  const axis: AxisProposal = {
    axis: str(o, "axis", at), batches: count(o, "batches", at), gaps: count(o, "gaps", at),
    shownRows: strings(o, "shownRows", at), hiddenRows: count(o, "hiddenRows", at),
    outcome: oneOf<AxisProposal["outcome"]>(o, "outcome", OUTCOMES, at),
    motifs: list(o, "motifs", at, motifOf), dropped: list(o, "dropped", at, droppedOf),
  };
  if (o.reason !== undefined) axis.reason = str(o, "reason", at);
  return axis;
}

export function parseProposalsFile(text: string): { ok: true; file: ProposalsFile } | { ok: false; problem: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, problem: `not JSON (${firstLineOf(e)})` };
  }
  try {
    const o = obj(raw, THE_TOP_LEVEL);
    if (o.version !== 1) throw new Shape("version");
    const read = obj(o.read, "read");
    const counts = Object.fromEntries(READ_KEYS.map((k) => [k, count(read, k, "read")])) as ProposalsFile["read"];
    const file: ProposalsFile = {
      version: 1, date: str(o, "date", ""), work: str(o, "work", ""),
      read: counts, axes: list(o, "axes", "", axisOf),
    };
    return { ok: true, file };
  } catch (e) {
    if (e instanceof Shape) return { ok: false, problem: hasTheWrongShape(e.message) };
    throw e;
  }
}

export function serializeProposalsFile(file: ProposalsFile): string {
  return JSON.stringify(file, null, 1) + "\n";
}

// ---- the lines a decision prints ----

/** The start of every harness owner's path: a repository pack, in the orkeon-workshop repository. */
export const HARNESS_REPO_PACKS = ".devcontainer/harness/packs/repo-";

/** A name of a path segment a rule may carry: non-empty, no edge space, no backslash, not dots alone. */
function isPlainSegment(segment: string | undefined): segment is string {
  return segment !== undefined && segment !== "" && segment === segment.trim() && !segment.includes("\\")
    && !/^\.+$/.test(segment);
}

/** A harness owner, a rule of a repository pack (`<HARNESS_REPO_PACKS><name>/claude/rules/<file>`, name and file
 *  plain segments, no deeper folder) → its deployed copy in the checkout; any other path → null. */
export function deployedHarnessPath(path: string): string | null {
  if (!path.startsWith(HARNESS_REPO_PACKS)) return null;
  const [name, claude, rules, file, ...deeper] = path.slice(HARNESS_REPO_PACKS.length).split("/");
  if (!isPlainSegment(name) || claude !== "claude" || rules !== "rules" || !isPlainSegment(file) || deeper.length > 0) {
    return null;
  }
  return `.claude/rules/${file}`;
}

/** Whether a harness owner's path is a rule of a repository pack, the only harness file a motif may own. */
export function isHarnessRule(path: string): boolean {
  return deployedHarnessPath(path) !== null;
}

export function patchLines(motif: Motif): string[] {
  return [
    `file: ${motif.owner.path}`,
    ...motif.linesRemoved.map((l) => `- ${l}`),
    ...motif.linesAdded.map((l) => `+ ${l}`),
  ];
}

/** Whether an Orkeon Code motif keeps to the rules its owner, never read, sets: a listed destination, status new and
 *  no line removed. */
export function isOrkeonCodeChange(motif: Pick<Motif, "owner" | "status" | "linesRemoved">): boolean {
  return ORKEON_CODE_DESTINATIONS.includes(motif.owner.path) && motif.status === "new"
    && motif.linesRemoved.every((l) => l.trim() === "");
}

/** The lines printed for a motif: the patch for an Orkeon Code or a harness owner, the change to make for a
 *  repository owner. The owner rules are checked again, since a proposals.json may come from before them or be edited
 *  by hand: a harness owner that is no rule of a repository pack, or an Orkeon Code motif off its rules, is said in
 *  one line with no patch. */
export function acceptLines(motif: Motif): string[] {
  if (motif.owner.kind === "harness" && !isHarnessRule(motif.owner.path)) {
    return [acceptedNotAHarnessRule(motif.id, motif.title, motif.owner.path)];
  }
  if (motif.owner.kind === "orkeon-code" && !isOrkeonCodeChange(motif)) {
    return [acceptedNotAnOrkeonCodeChange(motif.id, motif.title, motif.owner.path)];
  }
  const head = motif.owner.kind === "harness"
    ? acceptedHarness(motif.id, motif.title)
    : motif.owner.kind === "orkeon-code"
      ? acceptedOrkeonCode(motif.id, motif.title)
      : acceptedRepository(motif.id, motif.title, motif.owner.path);
  return [head, ...patchLines(motif).map((l) => `  ${l}`)];
}
