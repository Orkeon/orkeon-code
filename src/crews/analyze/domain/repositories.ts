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

/** A package id two repositories or more declare in their manifests, with the versions each writes. */
export interface SharedDeclared {
  /** The id as written where it is first read: NuGet ids are compared ignoring case, npm names as written. */
  name: string;
  ecosystem: DeclaredEcosystem;
  /** The repositories that declare it, in the order of the repository folders, each with the distinct versions its
   *  packages write, in the order read: none when none of them writes one. */
  users: Array<{ repository: string; versions: string[] }>;
  /** Two distinct versions written or more, between the repositories or inside one. */
  differs: boolean;
}

/** What the manifests of the packages read declare, over several repositories. */
export interface DeclaredReading {
  /** The ids two repositories or more declare, those whose versions differ first, then the most shared, then by
   *  ecosystem and name. */
  shared: SharedDeclared[];
  /** The ids two repositories or more declare that name a package of the index (a `fqn`), left out of `shared`. */
  indexed: number;
  /** Each distinct note the manifests' reads gave, with how many packages gave it, in the order read. */
  notes: Array<{ note: string; packages: number }>;
  /** Packages read whose manifest declares something but whose repository is unknown: counted for none. */
  unplaced: number;
}

/** The package ids declared by two repositories or more, from the manifests of the packages read (`declared`,
 *  absent when not asked). A package outside every repository counts for none. */
export function sharedDeclared(
  scanned: readonly PackageSummary[], repositoryOf: ReadonlyMap<string, string>, folders: readonly string[],
): DeclaredReading {
  const found = new Map<string, {
    name: string; ecosystem: DeclaredEcosystem; indexed: boolean; versions: Map<string, string[]>;
  }>();
  const notes = new Map<string, number>();
  let unplaced = 0;
  for (const p of scanned) {
    if (p.declared === undefined) continue;
    if (p.declared.note !== undefined) notes.set(p.declared.note, (notes.get(p.declared.note) ?? 0) + 1);
    const repository = repositoryOf.get(p.fqn);
    if (repository === undefined) {
      if (p.declared.dependencies.length > 0) unplaced++;
      continue;
    }
    for (const d of p.declared.dependencies) {
      const ecosystem: DeclaredEcosystem = d.group === undefined ? "NuGet" : "npm";
      const key = `${ecosystem}::${ecosystem === "NuGet" ? d.name.toLowerCase() : d.name}`;
      let entry = found.get(key);
      if (entry === undefined) found.set(key, entry = { name: d.name, ecosystem, indexed: false, versions: new Map() });
      if (d.fqn !== undefined) entry.indexed = true;
      let versions = entry.versions.get(repository);
      if (versions === undefined) entry.versions.set(repository, versions = []);
      if (d.version !== undefined && !versions.includes(d.version)) versions.push(d.version);
    }
  }
  const order = new Map(folders.map((f, i) => [f, i]));
  const text = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  const several = [...found.values()].filter((e) => e.versions.size > 1);
  const shared = several.filter((e) => !e.indexed)
    .map((e): SharedDeclared => ({
      name: e.name,
      ecosystem: e.ecosystem,
      users: [...e.versions].map(([repository, versions]) => ({ repository, versions }))
        .sort((a, b) => (order.get(a.repository) ?? 0) - (order.get(b.repository) ?? 0)),
      differs: new Set([...e.versions.values()].flat()).size > 1,
    }))
    .sort((a, b) => Number(b.differs) - Number(a.differs) || b.users.length - a.users.length
      || text(a.ecosystem, b.ecosystem) || text(a.name.toLowerCase(), b.name.toLowerCase()));
  return {
    shared,
    indexed: several.length - shared.length,
    notes: [...notes].map(([note, packages]) => ({ note, packages })),
    unplaced,
  };
}
