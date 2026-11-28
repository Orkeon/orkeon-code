// The packages the repository tests place: each with the paths of its exports, as package_summary returns them;
// the imports leaving the index read in each repository, and the external names they give.
import type { PackageSummary } from "../../../../src/shared/domain/code-intel-contract.ts";
import type {
  ExternalName, RepositoryImports, SharedExternal,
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
