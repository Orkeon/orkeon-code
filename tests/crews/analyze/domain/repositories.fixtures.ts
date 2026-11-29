// The packages the repository tests place: each with the paths of its exports, as package_summary returns them;
// the imports leaving the index read in each repository, and the external names they give.
import type { DeclaredDependency, PackageSummary } from "../../../../src/shared/domain/code-intel-contract.ts";
import type {
  ExternalName, RepositoryImports, SharedDeclared, SharedExternal,
} from "../../../../src/crews/analyze/domain/repositories.ts";
import { WORKSPACE } from "../../../../src/shared/domain/vfs.ts";

const fqnOf = (name: string): string => `${WORKSPACE}::${name}`;

/** A package whose code sits under the top folder `folder`, depending on the packages named. */
export function packageIn(folder: string, name: string, dependencies: string[] = []): PackageSummary {
  return {
    fqn: fqnOf(name), name, files: 2, symbols: 4, dependencies: dependencies.map(fqnOf), entryPoints: [],
    exports: [`${WORKSPACE}/${folder}/src/${name}/A.cs::A`, `${WORKSPACE}/${folder}/src/${name}/B.cs::B`],
  };
}

/** A package with the entry modules and exports given, as the index names them. */
export function packageNaming(entryPoints: string[], exports: string[]): PackageSummary {
  return { fqn: fqnOf("P"), name: "P", files: 1, symbols: 1, dependencies: [], entryPoints, exports };
}

/** Packages and the top folder each sits in: none when its names give no folder, or more than one. */
export const FOLDER_CASES: readonly { readonly name: string; readonly pkg: PackageSummary; readonly folder: string | undefined }[] = [
  { name: "reads the folder from the exports", pkg: packageNaming([], [`${WORKSPACE}/api/src/A.cs::A`]), folder: "api" },
  { name: "reads the folder from an entry module", pkg: packageNaming([`${WORKSPACE}/api/src/Program.cs`], []), folder: "api" },
  { name: "gives none to a package whose names sit in two folders",
    pkg: packageNaming([], [`${WORKSPACE}/api/src/A.cs::A`, `${WORKSPACE}/web/src/A.cs::A`]), folder: undefined },
  { name: "gives none to a package with a file at the root of the checkout",
    pkg: packageNaming([], [`${WORKSPACE}/api/src/A.cs::A`, `${WORKSPACE}/build.cs::Build`]), folder: undefined },
  { name: "gives none to a package that names nothing", pkg: packageNaming([], []), folder: undefined },
  { name: "gives none to a name outside the checkout", pkg: packageNaming([], ["/elsewhere/api/A.cs::A"]), folder: undefined },
];

/** Packages, and whether the index names no file of each. */
export const NAMES_NO_FILE_CASES: readonly { readonly name: string; readonly pkg: PackageSummary; readonly none: boolean }[] = [
  { name: "says a package with neither entry module nor export names no file", pkg: packageNaming([], []), none: true },
  { name: "says a package with an export names a file", pkg: packageNaming([], [`${WORKSPACE}/a.cs::A`]), none: false },
  { name: "says a package with an entry module names a file", pkg: packageNaming([`${WORKSPACE}/main.py`], []), none: false },
];

/** Two services and a documentation folder: the API and its tests take the contracts of the platform. */
export const ACROSS: PackageSummary[] = [
  packageIn("api", "Api", ["Api.Domain", "Platform.Sdk", "Platform.Models"]),
  packageIn("api", "Api.Domain"),
  packageIn("platform", "Platform.Sdk", ["Platform.Models"]),
  packageIn("platform", "Platform.Models"),
  packageIn("docs", "convert"),
  packageIn("api", "Api.Tests", ["Api", "Platform.Sdk"]),
];

/** The repository of each package of ACROSS, `docs` being no repository. */
export const ACROSS_REPOSITORIES: ReadonlyArray<readonly [string, string]> = [
  [fqnOf("Api"), "api"], [fqnOf("Api.Domain"), "api"], [fqnOf("Platform.Sdk"), "platform"],
  [fqnOf("Platform.Models"), "platform"], [fqnOf("Api.Tests"), "api"],
];

/** What crosses between the repositories of ACROSS. */
export const ACROSS_DEPENDENCIES = [
  {
    from: "api", to: "platform",
    edges: [
      { from: fqnOf("Api"), to: [fqnOf("Platform.Sdk"), fqnOf("Platform.Models")] },
      { from: fqnOf("Api.Tests"), to: [fqnOf("Platform.Sdk")] },
    ],
  },
];

/** The imports leaving the index read in `repository`: each module of it (a path under the repository) with the
 *  external nodes it imports. */
export function importsOf(
  repository: string, modules: Record<string, string[]>, truncated = false,
): RepositoryImports {
  const edges = Object.entries(modules).flatMap(([module, ids]) =>
    ids.map((to) => ({ from: `${WORKSPACE}/${repository}/${module}#module@0`, to })));
  return { repository, imports: { edges, truncated } };
}

/** External node ids and the name each one gives. */
export const EXTERNAL_NAME_CASES: readonly { readonly name: string; readonly id: string; readonly expected: ExternalName }[] = [
  { name: "reads the ecosystem and the namespace of a dotnet import", id: "ext::dotnet::Newtonsoft.Json",
    expected: { ecosystem: "dotnet", name: "Newtonsoft.Json" } },
  { name: "names the package of an npm import of a file inside it", id: "ext::npm::lodash/fp",
    expected: { ecosystem: "npm", name: "lodash" } },
  { name: "keeps the scope of a scoped npm package", id: "ext::npm::@angular/core/testing",
    expected: { ecosystem: "npm", name: "@angular/core" } },
  { name: "keeps a Go import path whole", id: "ext::go::github.com/spf13/cobra",
    expected: { ecosystem: "go", name: "github.com/spf13/cobra" } },
  { name: "gives no ecosystem to an id that names none", id: "ext::left-pad", expected: { ecosystem: "", name: "left-pad" } },
];

/** External names and whether each is the platform's own. */
export const PLATFORM_CASES: readonly { readonly name: string; readonly external: ExternalName; readonly platform: boolean }[] = [
  { name: "takes dotnet System for the platform", external: { ecosystem: "dotnet", name: "System" }, platform: true },
  { name: "takes a namespace under dotnet Microsoft for the platform",
    external: { ecosystem: "dotnet", name: "Microsoft.Extensions.Logging" }, platform: true },
  { name: "takes a dotnet namespace that only starts like System for none",
    external: { ecosystem: "dotnet", name: "SystemTextJsonHelpers" }, platform: false },
  { name: "takes a NuGet namespace for none", external: { ecosystem: "dotnet", name: "Newtonsoft.Json" }, platform: false },
  { name: "takes an npm node: module for the platform", external: { ecosystem: "npm", name: "node:fs" }, platform: true },
  { name: "takes an npm package for none", external: { ecosystem: "npm", name: "react" }, platform: false },
  { name: "takes a Go path without a dot in its first element for the standard library",
    external: { ecosystem: "go", name: "net/http" }, platform: true },
  { name: "takes a Go module path for none", external: { ecosystem: "go", name: "github.com/spf13/cobra" }, platform: false },
  { name: "takes Rust std for the platform", external: { ecosystem: "cargo", name: "std" }, platform: true },
  { name: "takes a Python module for none", external: { ecosystem: "pypi", name: "os" }, platform: false },
];

/** Four repositories: `react` imported by three, `Newtonsoft.Json` by two (by two modules in `api`), `System.Linq`
 *  by two, `lodash` (through two of its files) by `web` alone. */
export const SHARED_READS: RepositoryImports[] = [
  importsOf("api", {
    "src/A.cs": ["ext::dotnet::Newtonsoft.Json", "ext::dotnet::System.Linq"], "src/B.cs": ["ext::dotnet::Newtonsoft.Json"],
  }),
  importsOf("web", { "src/a.ts": ["ext::npm::react", "ext::npm::lodash/fp", "ext::npm::lodash"] }),
  importsOf("billing", {
    "src/C.cs": ["ext::dotnet::Newtonsoft.Json", "ext::dotnet::System.Linq"], "src/c.ts": ["ext::npm::react"],
  }),
  importsOf("admin", { "src/d.ts": ["ext::npm::react"] }),
];

/** The external dependencies SHARED_READS share, the most shared first. */
export const SHARED_EXPECTED: SharedExternal[] = [
  { ecosystem: "npm", name: "react", platform: false,
    users: [{ repository: "web", modules: 1 }, { repository: "billing", modules: 1 }, { repository: "admin", modules: 1 }] },
  { ecosystem: "dotnet", name: "Newtonsoft.Json", platform: false,
    users: [{ repository: "api", modules: 2 }, { repository: "billing", modules: 1 }] },
  { ecosystem: "dotnet", name: "System.Linq", platform: true,
    users: [{ repository: "api", modules: 1 }, { repository: "billing", modules: 1 }] },
];

/** A package placed in `repository` (null: in none) whose manifest declares `dependencies`, its read giving `note`
 *  when one is given. */
export function declaring(repository: string | null, name: string, dependencies: DeclaredDependency[], note?: string) {
  const pkg: PackageSummary = {
    ...packageIn(repository ?? "tools", name), declared: note === undefined ? { dependencies } : { dependencies, note },
  };
  return { pkg, repository };
}

type Declaring = ReturnType<typeof declaring>;

/** What sharedDeclared reads of `declaring` results: the packages, their repositories, the repository folders. */
export function declaredReads(packages: readonly Declaring[]) {
  return {
    scanned: packages.map((p) => p.pkg),
    repositoryOf: new Map(packages.flatMap((p) => (p.repository === null ? [] : [[p.pkg.fqn, p.repository] as const]))),
    folders: [...new Set(packages.flatMap((p) => (p.repository === null ? [] : [p.repository])))],
  };
}

const nuget = (name: string, version?: string): DeclaredDependency => (version === undefined ? { name } : { name, version });
const npm = (name: string, version: string): DeclaredDependency => ({ name, version, group: "dependencies" });

/** A repository declaring an id, with the versions read and whether one of its packages had none read. */
const user = (repository: string, versions: string[], missing = false) => ({ repository, versions, missing });

/** A shared id as sharedDeclared reports it, `missing` taken from its users. */
function shared(
  name: string, ecosystem: SharedDeclared["ecosystem"], differs: boolean, users: SharedDeclared["users"], indexed = false,
): SharedDeclared {
  return { name, ecosystem, indexed, users, differs, missing: users.some((u) => u.missing) };
}

/** Cases of sharedDeclared: the packages read, and the ids it reports as shared. */
export const SHARED_DECLARED_CASES: readonly {
  readonly name: string; readonly packages: readonly Declaring[]; readonly expected: SharedDeclared[];
}[] = [
  {
    name: "lists an id two repositories declare, with the version each writes",
    packages: [declaring("api", "Api", [nuget("Serilog", "3.1.1")]), declaring("billing", "Billing", [nuget("Serilog", "3.1.1")])],
    expected: [shared("Serilog", "NuGet", false, [user("api", ["3.1.1"]), user("billing", ["3.1.1"])])],
  },
  {
    name: "leaves out an id one repository alone declares, however many of its packages do",
    packages: [declaring("api", "Api", [nuget("Dapper", "2.1.35")]), declaring("api", "Api.Data", [nuget("Dapper", "2.1.35")]),
      declaring("billing", "Billing", [])],
    expected: [],
  },
  {
    name: "puts the ids whose versions differ first, the most shared next",
    packages: [
      declaring("api", "Api", [nuget("Dapper", "2.1.35"), nuget("Serilog", "3.1.1"), nuget("Polly", "8.4.0")]),
      declaring("billing", "Billing", [nuget("Dapper", "2.1.35"), nuget("Serilog", "4.0.0"), nuget("Polly", "8.4.0")]),
      declaring("admin", "Admin", [nuget("Polly", "8.4.0")]),
    ],
    expected: [
      shared("Serilog", "NuGet", true, [user("api", ["3.1.1"]), user("billing", ["4.0.0"])]),
      shared("Polly", "NuGet", false, [user("api", ["8.4.0"]), user("billing", ["8.4.0"]), user("admin", ["8.4.0"])]),
      shared("Dapper", "NuGet", false, [user("api", ["2.1.35"]), user("billing", ["2.1.35"])]),
    ],
  },
  {
    name: "keeps the distinct versions the packages of one repository write, and marks them as differing",
    packages: [declaring("api", "Api", [nuget("Serilog", "3.1.1")]), declaring("api", "Api.Jobs", [nuget("Serilog", "4.0.0")]),
      declaring("billing", "Billing", [nuget("Serilog", "3.1.1")])],
    expected: [shared("Serilog", "NuGet", true, [user("api", ["3.1.1", "4.0.0"]), user("billing", ["3.1.1"])])],
  },
  {
    name: "does not take a version not read for a different one, and says it was not read",
    packages: [declaring("api", "Api", [nuget("Serilog")]), declaring("billing", "Billing", [nuget("Serilog", "3.1.1")])],
    expected: [shared("Serilog", "NuGet", false, [user("api", [], true), user("billing", ["3.1.1"])])],
  },
  {
    name: "keeps a version read beside one not read in the packages of one repository",
    packages: [declaring("api", "Api", [nuget("Serilog", "3.1.1")]), declaring("api", "Api.Jobs", [nuget("Serilog")]),
      declaring("billing", "Billing", [nuget("Serilog", "3.1.1")])],
    expected: [shared("Serilog", "NuGet", false, [user("api", ["3.1.1"], true), user("billing", ["3.1.1"])])],
  },
  {
    name: "lists an id that names a package of the index when its versions differ",
    packages: [
      declaring("api", "Api", [{ name: "Platform.Sdk", version: "1.2.0", fqn: fqnOf("Platform.Sdk") }]),
      declaring("billing", "Billing", [{ name: "Platform.Sdk", version: "1.1.0", fqn: fqnOf("Platform.Sdk") }]),
    ],
    expected: [shared("Platform.Sdk", "NuGet", true, [user("api", ["1.2.0"]), user("billing", ["1.1.0"])], true)],
  },
  {
    name: "lists an id that names a package of the index when a version of it is not read",
    packages: [
      declaring("api", "Api", [{ name: "Platform.Sdk", version: "1.2.0", fqn: fqnOf("Platform.Sdk") }]),
      declaring("billing", "Billing", [{ name: "Platform.Sdk", fqn: fqnOf("Platform.Sdk") }]),
    ],
    expected: [shared("Platform.Sdk", "NuGet", false, [user("api", ["1.2.0"]), user("billing", [], true)], true)],
  },
  {
    name: "compares NuGet ids ignoring case, and names one as it is first written",
    packages: [declaring("api", "Api", [nuget("Newtonsoft.Json", "13.0.3")]),
      declaring("billing", "Billing", [nuget("newtonsoft.json", "13.0.3")])],
    expected: [shared("Newtonsoft.Json", "NuGet", false, [user("api", ["13.0.3"]), user("billing", ["13.0.3"])])],
  },
  {
    name: "compares npm names as written, apart from NuGet ids",
    packages: [declaring("web", "web", [npm("react", "^18.2.0"), npm("Moment", "2.30.1")]),
      declaring("admin", "admin", [npm("react", "^17.0.2"), npm("moment", "2.30.1")]),
      declaring("api", "Api", [nuget("react", "1.0.0")])],
    expected: [shared("react", "npm", true, [user("web", ["^18.2.0"]), user("admin", ["^17.0.2"])])],
  },
  {
    name: "counts for no repository what a package outside them declares",
    packages: [declaring("api", "Api", [nuget("Serilog", "3.1.1")]), declaring(null, "convert", [nuget("Serilog", "4.0.0")])],
    expected: [],
  },
];

const PYPROJECT_NOTE = "manifest kind 'pyproject' is not read: only csproj and package.json are";
const OLD_PATH = `${WORKSPACE}/billing/src/Billing.Old/Billing.Old.csproj`;
const LEGACY_PATH = `${WORKSPACE}/billing/src/Billing.Legacy/Billing.Legacy.csproj`;

/** Two repositories declaring the indexed package `Platform.Sdk` (its fqn known) at one version; two packages whose
 *  manifests are of a kind not read, two whose manifests were not found at two paths; a package outside the
 *  repositories that declares one. */
export const DECLARED_WITH_NOTES = declaredReads([
  declaring("api", "Api", [{ name: "Platform.Sdk", version: "1.2.0", fqn: fqnOf("Platform.Sdk") }]),
  declaring("billing", "Billing", [{ name: "Platform.Sdk", version: "1.2.0", fqn: fqnOf("Platform.Sdk") }]),
  declaring("api", "api-scripts", [], PYPROJECT_NOTE),
  declaring("billing", "billing-scripts", [], PYPROJECT_NOTE),
  declaring("billing", "Billing.Old", [], `manifest ${OLD_PATH} was not found`),
  declaring("billing", "Billing.Legacy", [], `manifest ${LEGACY_PATH} was not found`),
  declaring(null, "convert", [nuget("Serilog", "4.0.0")]),
]);

/** What sharedDeclared tells of DECLARED_WITH_NOTES. */
export const DECLARED_WITH_NOTES_EXPECTED = {
  shared: [],
  indexed: 1,
  asked: 7,
  read: 3,
  unread: [],
  notes: [
    { reason: PYPROJECT_NOTE, packages: 2 },
    { reason: "manifest … was not found", path: OLD_PATH, packages: 2 },
  ],
  unplaced: 1,
};

/** Three repositories: `api` and `billing` each with a manifest read, `data` with none, one of `billing`'s not read. */
export const DECLARED_PARTLY_READ = declaredReads([
  declaring("api", "Api", [nuget("Serilog", "3.1.1")]),
  declaring("billing", "Billing", [nuget("Polly", "8.4.0")]),
  declaring("billing", "billing-scripts", [], PYPROJECT_NOTE),
  declaring("data", "data-jobs", [], PYPROJECT_NOTE),
]);

/** A package of `api` whose manifest was read, one outside every repository whose manifest was not. */
export const DECLARED_OUTSIDE = declaredReads([
  declaring("api", "Api", [nuget("Serilog", "3.1.1")]),
  declaring(null, "convert-scripts", [], PYPROJECT_NOTE),
]);

/** Two repositories whose manifests were read, and a third repository folder none of whose packages was read. */
export const DECLARED_FOLDER_NOT_SCANNED = {
  ...declaredReads([
    declaring("api", "Api", [nuget("Serilog", "3.1.1")]),
    declaring("billing", "Billing", [nuget("Polly", "8.4.0")]),
  ]),
  folders: ["api", "billing", "data"],
};

/** The runtime's notes (ManifestDependencyReader), each with the reason and the path noteReason gives. */
export const NOTE_REASON_CASES: readonly {
  readonly note: string; readonly expected: { reason: string; path?: string };
}[] = [
  { note: PYPROJECT_NOTE, expected: { reason: PYPROJECT_NOTE } },
  { note: "the index recorded no manifest for this package",
    expected: { reason: "the index recorded no manifest for this package" } },
  { note: `manifest ${OLD_PATH} was not found`, expected: { reason: "manifest … was not found", path: OLD_PATH } },
  { note: `manifest ${OLD_PATH} is not readable under the mounts`,
    expected: { reason: "manifest … is not readable under the mounts", path: OLD_PATH } },
  { note: `manifest ${OLD_PATH} could not be read`, expected: { reason: "manifest … could not be read", path: OLD_PATH } },
  { note: `manifest ${OLD_PATH} is not well-formed XML`,
    expected: { reason: "manifest … is not well-formed XML", path: OLD_PATH } },
  { note: `manifest ${WORKSPACE}/web/package.json is not well-formed JSON`,
    expected: { reason: "manifest … is not well-formed JSON", path: `${WORKSPACE}/web/package.json` } },
  { note: `${WORKSPACE}/billing/Directory.Packages.props could not be read: the versions it gives are missing`,
    expected: { reason: "… could not be read: the versions it gives are missing",
      path: `${WORKSPACE}/billing/Directory.Packages.props` } },
  { note: `${WORKSPACE}/billing/Directory.Packages.props is not well-formed XML: the versions it gives are missing`,
    expected: { reason: "… is not well-formed XML: the versions it gives are missing",
      path: `${WORKSPACE}/billing/Directory.Packages.props` } },
  { note: `manifest ${WORKSPACE}/web/package.json is not a JSON object`,
    expected: { reason: "manifest … is not a JSON object", path: `${WORKSPACE}/web/package.json` } },
  { note: `manifest ${WORKSPACE}/what is not here/Old.csproj was not found`,
    expected: { reason: "manifest … was not found", path: `${WORKSPACE}/what is not here/Old.csproj` } },
  { note: `manifest ${WORKSPACE}/it could not be/Old.csproj could not be read`,
    expected: { reason: "manifest … could not be read", path: `${WORKSPACE}/it could not be/Old.csproj` } },
];
