// Finds the repository pack of a checkout (the opened folder's, or a repository's under it, ADR 0054): `.orkeon/repo.yaml` first, else the first
// `repo-*` pack the harness deployed under `.claude/harness/packs/`, in sorted order. The
// first file that exists decides: one that cannot be read or does not parse gives a
// warning and no pack, and no other file is tried after it.
import type { Files } from "../ports.ts";
import { parseRepoPack } from "../../domain/dev/repo-pack.ts";
import type { RepoPack, RepoPackIssue } from "../../domain/dev/repo-pack.ts";
import { formatYamlError } from "../../domain/dev/yaml-subset.ts";
import { WORKSPACE, workspaceRelative } from "../../domain/vfs.ts";
import type { CheckoutRoot, Checkouts } from "../../domain/dev/checkouts.ts";
import { repositoryBuildOutputs } from "../../domain/dev/checkouts.ts";
import { packIgnored, packUnreadable, severalPacks } from "./messages.ts";
import { firstLineOf } from "../../domain/error-text.ts";

export const ORKEON_PACK_PATH = `${WORKSPACE}/.orkeon/repo.yaml`;
export const HARNESS_PACKS_DIR = `${WORKSPACE}/.claude/harness/packs`;

export interface FoundPack {
  path: string;            // VFS path read
  shown: string;           // path without "/workspace/", e.g. ".orkeon/repo.yaml"
  origin: "orkeon" | "harness";
  pack: RepoPack;
  issues: RepoPackIssue[];
}
export interface PackLookup { found: FoundPack | null; warnings: string[] }

const LIST_CAP = 200;

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const isNotFound = (e: unknown): boolean => /not found/i.test(messageOf(e));
const shownOf = (path: string): string => workspaceRelative(path);

type Attempt = { kind: "absent" } | { kind: "failed"; error: unknown } | { kind: "read"; text: string };

async function attempt(files: Pick<Files, "read">, path: string): Promise<Attempt> {
  try {
    return { kind: "read", text: await files.read(path) };
  } catch (e) {
    return isNotFound(e) ? { kind: "absent" } : { kind: "failed", error: e };
  }
}

function decide(path: string, origin: FoundPack["origin"], a: Exclude<Attempt, { kind: "absent" }>, warnings: string[]): PackLookup {
  const shown = shownOf(path);
  if (a.kind === "failed") {
    const first = firstLineOf(a.error);
    warnings.push(packUnreadable(shown, first));
    return { found: null, warnings };
  }
  const parsed = parseRepoPack(a.text);
  if (!parsed.ok) {
    warnings.push(packIgnored(formatYamlError(shown, parsed.error)));
    return { found: null, warnings };
  }
  for (const issue of parsed.issues) warnings.push(`${shown}: ${issue.key}: ${issue.message}`);
  return { found: { path, shown, origin, pack: parsed.pack, issues: parsed.issues }, warnings };
}

export async function findRepoPack(files: Pick<Files, "read" | "list">, root?: CheckoutRoot): Promise<PackLookup> {
  const warnings: string[] = [];
  const base = root?.vfs ?? WORKSPACE;
  const ownPath = `${base}/.orkeon/repo.yaml`;
  const packsDir = `${base}/.claude/harness/packs`;
  const own = await attempt(files, ownPath);
  if (own.kind !== "absent") return decide(ownPath, "orkeon", own, warnings);

  let entries: string[];
  try {
    entries = await files.list(packsDir, LIST_CAP);
  } catch {
    entries = [];
  }
  const packs = entries.filter((e) => /^repo-/.test(e)).sort();
  for (const entry of packs) {
    const path = `${packsDir}/${entry}/references/repo.yaml`;
    const a = await attempt(files, path);
    if (a.kind === "absent") continue;
    if (packs.length > 1) {
      warnings.push(severalPacks(packs.join(", "), shownOf(path)));
    }
    return decide(path, "harness", a, warnings);
  }
  return { found: null, warnings };
}

/** One repository of a folder of several and its own pack (ADR 0054), null when it has none. */
export interface RepositoryPack { root: CheckoutRoot; found: FoundPack | null }

/** Each repository's pack in a folder of several, in the order of the checkouts, their warnings added to
 *  `warnings`; [] in one checkout, whose pack the dev context already holds. */
export async function repositoryPacks(
  files: Pick<Files, "read" | "list">, checkouts: Checkouts, warnings: string[],
): Promise<RepositoryPack[]> {
  if (checkouts.kind === "single") return [];
  const out: RepositoryPack[] = [];
  for (const root of checkouts.roots) {
    const lookup = await findRepoPack(files, root);
    warnings.push(...lookup.warnings);
    out.push({ root, found: lookup.found });
  }
  return out;
}

/** The build outputs a brief's inventory leaves out: the pack's in one checkout, each repository's under its folder
 *  in a folder of several. */
export function buildOutputsOf(single: RepoPack | null, repositories: readonly RepositoryPack[]): string[] {
  if (repositories.length === 0) return single?.layout.buildOutputs ?? [];
  return repositoryBuildOutputs(repositories.map((r) => ({ name: r.root.name, buildOutputs: r.found?.pack.layout.buildOutputs ?? [] })));
}
