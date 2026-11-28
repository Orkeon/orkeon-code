// /analyze over a folder of several repositories — which repository a package belongs to, and what crosses
// from one to another, which external dependencies several of them import and which packages several declare. Pure:
// the use case finds which top folders are repositories (the Files port) and reads their imports and manifests (the
// CodeIndex port), and passes them here.

import {
  EXTERNAL_NODE_PREFIX, type ExternalImports, type PackageSummary,
} from "../../../shared/domain/code-intel-contract.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";

/** The top folder of the checkout a name of the index sits in: "/workspace/api/src/a.cs::F" is "api"; none
 *  for a file at the root of the checkout, or a name outside it. */
function topFolder(fqn: string): string | undefined {
  if (!fqn.startsWith(`${WORKSPACE}/`)) return undefined;
  const symbol = fqn.indexOf("::");
  const path = fqn.slice(WORKSPACE.length + 1, symbol < 0 ? undefined : symbol);
  const slash = path.indexOf("/");
  return slash > 0 ? path.slice(0, slash) : undefined;
}

/** The top folder a package's code sits in, read from its entry modules and public exports: the index
 *  names a package without its path. None when they name no folder, or more than one: a package name two
 *  repositories share is one package for the index. */
export function packageFolder(p: PackageSummary): string | undefined {
  const names = [...p.entryPoints, ...p.exports];
  const folders = new Set(names.map(topFolder));
  const [only] = folders;
  return folders.size === 1 ? only : undefined;
}

/** Whether the index names no file of a package — no entry module, no public export: its repository is
 *  unknown, where another package outside every repository sits outside them or across several. */
export function namesNoFile(p: PackageSummary): boolean {
  return p.entryPoints.length === 0 && p.exports.length === 0;
}

/** The repository of each package read, by fqn, given the top folders that are repositories. Empty unless
 *  two folders at least are repositories: one repository alone is an ordinary checkout. */
export function packageRepositories(
  scanned: PackageSummary[], repositories: readonly string[],
): Map<string, string> {
  const of = new Map<string, string>();
  if (repositories.length < 2) return of;
  const known = new Set(repositories);
  for (const p of scanned) {
    const folder = packageFolder(p);
    if (folder !== undefined && known.has(folder)) of.set(p.fqn, folder);
  }
  return of;
}

/** What one repository takes from another: its packages that depend on a package of the other, each with
 *  the packages it depends on there. */
export interface RepositoryDependency {
  from: string;
  to: string;
  edges: Array<{ from: string; to: string[] }>;
}

/** The dependencies that cross from a repository to another, grouped by pair of repositories, in the order
 *  of the packages read. A dependency on a package in no repository crosses nothing. */
export function repositoryDependencies(
  scanned: PackageSummary[], repositoryOf: ReadonlyMap<string, string>,
): RepositoryDependency[] {
  const pairs: RepositoryDependency[] = [];
  for (const p of scanned) {
    const from = repositoryOf.get(p.fqn);
    if (from === undefined) continue;
    for (const dependency of p.dependencies) {
      const to = repositoryOf.get(dependency);
      if (to === undefined || to === from) continue;
      let pair = pairs.find((d) => d.from === from && d.to === to);
      if (pair === undefined) pairs.push(pair = { from, to, edges: [] });
      let edge = pair.edges.find((e) => e.from === p.fqn);
      if (edge === undefined) pair.edges.push(edge = { from: p.fqn, to: [] });
      edge.to.push(dependency);
    }
  }
  return pairs;
}

/** The external imports read in one repository; null when the index did not answer for it. */
export interface RepositoryImports {
  repository: string;
  imports: ExternalImports | null;
}

/** An external dependency, as the import names it: a namespace or a module, never a package id nor a version. */
export interface ExternalName {
  /** The ecosystem the runtime names ("dotnet", "npm", "pypi", "go", "cargo"); empty when the id names none. */
  ecosystem: string;
  name: string;
}

/** An external dependency two repositories or more import, with how many of their modules import it. */
export interface SharedExternal extends ExternalName {
  /** Of the platform itself (platformName): listed apart from the others. */
  platform: boolean;
  /** The repositories that import it, in the order read. */
  users: Array<{ repository: string; modules: number }>;
}

/** The name of an external node: "ext::dotnet::Newtonsoft.Json" is `Newtonsoft.Json` of dotnet. An npm import of a
 *  file inside a package names its package: "lodash/fp" is `lodash`, "@scope/name/sub" is `@scope/name`. */
export function externalName(id: string): ExternalName {
  const rest = id.startsWith(EXTERNAL_NODE_PREFIX) ? id.slice(EXTERNAL_NODE_PREFIX.length) : id;
  const sep = rest.indexOf("::");
  if (sep < 0) return { ecosystem: "", name: rest };
  const ecosystem = rest.slice(0, sep);
  const name = rest.slice(sep + 2);
  if (ecosystem !== "npm") return { ecosystem, name };
  const segments = name.split("/");
  return { ecosystem, name: segments.slice(0, name.startsWith("@") ? 2 : 1).join("/") };
}

/** The crates every Rust program has, the standard library's. */
const RUST_PLATFORM = ["std", "core", "alloc"];

/** Whether an external name is the platform's own, by a rule of each ecosystem: dotnet `System` and `Microsoft`
 *  and the namespaces under them, npm `node:` modules, a Go import path whose first element has no dot (the
 *  standard library's), Rust `std`, `core` and `alloc`. Python's standard library has no such rule: none of it. */
export function platformName(n: ExternalName): boolean {
  switch (n.ecosystem) {
    case "dotnet":
      return /^(System|Microsoft)(\.|$)/.test(n.name);
    case "npm":
      return n.name.startsWith("node:");
    case "go":
      return !(n.name.split("/")[0] ?? "").includes(".");
    case "cargo":
      return RUST_PLATFORM.includes(n.name);
    default:
      return false;
  }
}

/** The external dependencies two repositories or more import, the most shared first, then the most imported (by
 *  modules, all repositories together), then by ecosystem and name. A repository counts the distinct modules of
 *  its own that import one. */
export function sharedExternals(reads: readonly RepositoryImports[]): SharedExternal[] {
  const found = new Map<string, { name: ExternalName; modules: Map<string, Set<string>> }>();
  for (const read of reads) {
    for (const edge of read.imports?.edges ?? []) {
      const name = externalName(edge.to);
      const key = `${name.ecosystem}::${name.name}`;
      let entry = found.get(key);
      if (entry === undefined) found.set(key, entry = { name, modules: new Map() });
      let modules = entry.modules.get(read.repository);
      if (modules === undefined) entry.modules.set(read.repository, modules = new Set());
      modules.add(edge.from);
    }
  }
  const order = new Map(reads.map((r, i) => [r.repository, i]));
  const total = (s: SharedExternal): number => s.users.reduce((sum, u) => sum + u.modules, 0);
  const text = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return [...found.values()]
    .filter((e) => e.modules.size > 1)
    .map((e): SharedExternal => ({
      ...e.name,
      platform: platformName(e.name),
      users: [...e.modules].map(([repository, modules]) => ({ repository, modules: modules.size }))
        .sort((a, b) => order.get(a.repository)! - order.get(b.repository)!),
    }))
    .sort((a, b) => b.users.length - a.users.length || total(b) - total(a)
      || text(a.ecosystem, b.ecosystem) || text(a.name, b.name));
}

/** The ecosystem of a declared package, from the manifest that declares it: a `package.json` names the group of
 *  each entry, a csproj none. */
export type DeclaredEcosystem = "NuGet" | "npm";

/** A package id two repositories or more declare in their manifests, with the versions read for each. */
export interface SharedDeclared {
  /** The id as written where it is first read: NuGet ids are compared ignoring case, npm names as written. */
  name: string;
  ecosystem: DeclaredEcosystem;
  /** It names a package of the index (a `fqn`): listed only when its versions differ or one is not read. */
  indexed: boolean;
  /** The repositories that declare it, in the order of the repository folders, each with the distinct versions read
   *  for its packages, in the order read, and whether one of its packages declares it with no version read. */
  users: Array<{ repository: string; versions: string[]; missing: boolean }>;
  /** Two distinct versions read or more, between the repositories or inside one. */
  differs: boolean;
  /** A package declares it with no version read: no difference, since nothing is known of that version. */
  missing: boolean;
}

/** A note of the manifests' reads, its path cut out so that the packages giving it for one reason count together. */
export interface DeclaredNote {
  /** The note with its path replaced by `…`, or the note itself when it names none. */
  reason: string;
  /** The path of the first note of that reason, when it names one. */
  path?: string;
  packages: number;
}

/** What the manifests of the packages read declare, over several repositories. */
export interface DeclaredReading {
  /** The ids two repositories or more declare, those whose versions differ first, then the most shared, then by
   *  ecosystem and name; an id naming a package of the index only when its versions differ or one is not read. */
  shared: SharedDeclared[];
  /** The ids two repositories or more declare that name a package of the index, their versions all read and
   *  agreeing, left out of `shared`. */
  indexed: number;
  /** The packages whose manifest was asked for, in a repository or outside them, as the notes count them. */
  asked: number;
  /** Those of them whose manifest was read. */
  read: number;
  /** The repositories none of whose manifests was read, a repository none of whose packages was read included, in
   *  the order of the repository folders. */
  unread: string[];
  /** Each reason the manifests' reads gave, with how many packages gave it, in the order read. */
  notes: DeclaredNote[];
  /** Packages read whose manifest declares something but whose repository is unknown: counted for none. */
  unplaced: number;
}

/** What stands for the path cut out of a note. */
const PATH_CUT = "…";

/** The runtime's notes that name a path (ManifestDependencyReader: `manifest <path> was not found`, `<path> could not
 *  be read: the versions it gives are missing`, …): the path runs from its leading `/` to the last of the endings the
 *  runtime writes, so a path that holds `is not` or `could not` itself stays whole. */
const NOTE_WITH_PATH =
  /^(manifest )?(\/.*)( (?:is not readable under the mounts|was not found|is not a JSON object|is not well-formed JSON|(?:could not be read|is not well-formed XML)(?:: the versions it gives are missing)?))$/s;

/** A note's reason, its path replaced by `…`, and the path it names. */
export function noteReason(note: string): { reason: string; path?: string } {
  const m = NOTE_WITH_PATH.exec(note);
  return m === null ? { reason: note } : { reason: `${m[1] ?? ""}${PATH_CUT}${m[3]}`, path: m[2] };
}

/** A manifest was read: no note, or a note beside what it declares (a `Directory.Packages.props` not read). */
const manifestRead = (p: PackageSummary): boolean =>
  p.declared !== undefined && (p.declared.note === undefined || p.declared.dependencies.length > 0);

/** The package ids declared by two repositories or more, from the manifests of the packages read (`declared`,
 *  absent when not asked). What a package outside every repository declares counts for none; its manifest counts
 *  among those asked and read. */
export function sharedDeclared(
  scanned: readonly PackageSummary[], repositoryOf: ReadonlyMap<string, string>, folders: readonly string[],
): DeclaredReading {
  const found = new Map<string, {
    name: string; ecosystem: DeclaredEcosystem; indexed: boolean;
    versions: Map<string, { versions: string[]; missing: boolean }>;
  }>();
  const notes = new Map<string, DeclaredNote>();
  const readIn = new Map<string, boolean>();
  let unplaced = 0;
  let asked = 0;
  let read = 0;
  for (const p of scanned) {
    if (p.declared === undefined) continue;
    if (p.declared.note !== undefined) {
      const { reason, path } = noteReason(p.declared.note);
      const known = notes.get(reason);
      if (known !== undefined) known.packages++;
      else notes.set(reason, path === undefined ? { reason, packages: 1 } : { reason, path, packages: 1 });
    }
    asked++;
    if (manifestRead(p)) read++;
    const repository = repositoryOf.get(p.fqn);
    if (repository === undefined) {
      if (p.declared.dependencies.length > 0) unplaced++;
      continue;
    }
    readIn.set(repository, (readIn.get(repository) ?? false) || manifestRead(p));
    for (const d of p.declared.dependencies) {
      const ecosystem: DeclaredEcosystem = d.group === undefined ? "NuGet" : "npm";
      const key = `${ecosystem}::${ecosystem === "NuGet" ? d.name.toLowerCase() : d.name}`;
      let entry = found.get(key);
      if (entry === undefined) found.set(key, entry = { name: d.name, ecosystem, indexed: false, versions: new Map() });
      if (d.fqn !== undefined) entry.indexed = true;
      let versions = entry.versions.get(repository);
      if (versions === undefined) entry.versions.set(repository, versions = { versions: [], missing: false });
      if (d.version === undefined) versions.missing = true;
      else if (!versions.versions.includes(d.version)) versions.versions.push(d.version);
    }
  }
  // A repository folder none of whose packages was read at all (a scan cut to the largest packages) is not compared.
  const placed = new Set(scanned.flatMap((p) => repositoryOf.get(p.fqn) ?? []));
  for (const f of folders) if (!placed.has(f)) readIn.set(f, false);
  const order = new Map(folders.map((f, i) => [f, i]));
  const rank = (repository: string): number => order.get(repository) ?? 0;
  const text = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  const several = [...found.values()].filter((e) => e.versions.size > 1).map((e): SharedDeclared => {
    const users = [...e.versions].map(([repository, v]) => ({ repository, versions: v.versions, missing: v.missing }))
      .sort((a, b) => rank(a.repository) - rank(b.repository));
    return {
      name: e.name, ecosystem: e.ecosystem, indexed: e.indexed, users,
      differs: new Set(users.flatMap((u) => u.versions)).size > 1,
      missing: users.some((u) => u.missing),
    };
  });
  // An id naming a package of the index is left out only when its versions were all read and agree.
  const shared = several.filter((e) => !e.indexed || e.differs || e.missing)
    .sort((a, b) => Number(b.differs) - Number(a.differs) || b.users.length - a.users.length
      || text(a.ecosystem, b.ecosystem) || text(a.name.toLowerCase(), b.name.toLowerCase()));
  return {
    shared,
    indexed: several.length - shared.length,
    asked,
    read,
    unread: [...readIn].filter(([, any]) => !any).map(([repository]) => repository).sort((a, b) => rank(a) - rank(b)),
    notes: [...notes.values()],
    unplaced,
  };
}
