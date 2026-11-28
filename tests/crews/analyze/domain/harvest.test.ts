// /analyze — harvest rendering tests, on the payload shapes captured live
// 2026-08-06 (see docs/b14-codeintel-probe-transcript.md) and at the pin. Run:
//   node --test tests/crews/analyze/domain/harvest.test.ts
import { describe, it } from "node:test";
import { strictEqual, deepStrictEqual, ok } from "node:assert";

import {
  MAX_ENTRY_PACKAGES, MAX_EXPORTS_PER_PACKAGE, MAX_LISTED_PACKAGES, displayFqn, edgeEndpointToPath, entryPackages,
  isTestPackage, packageCycles, rankExports, rankPackages, renderHarvest, selectPackages, startsProcess,
  buildSynthesisUser, MAX_SYNTHESIS_CONCEPTS, MAX_SHARED_EXTERNALS, MAX_SHARED_DECLARED, MAX_DECLARED_NOTES,
  MAX_SYNTHESIS_DIFFERING,
} from "../../../../src/crews/analyze/domain/harvest.ts";
import { SYNTHESIS_SYSTEM } from "../../../../src/crews/analyze/domain/prompts.ts";
import {
  CYCLIC, CYCLIC_CYCLES, DISPLAY_CASES, ENDPOINTS, EXPORTS_IN_INDEX_ORDER, EXPORTS_RANKED, HOSTED, HOSTED_ENTRIES,
  L1_ENTRIES, L1_RANKED, MODULE_GRAPH, NAMED_CYCLES_GRAPH, PACKAGE, SAMPLED_GRAPH, TEST_PACKAGE_CASES, mapPackages, packageExporting,
  rankedWithSmallHost, readPackage,
  HOSTS, HOSTS_ENTRIES, PROCESS_CASES, harvestAcrossRepositories, rankedAcrossRepositories,
  rankedAcrossThreeRepositories, harvestWithExternals, readImports, sharedNamespaces,
  csproj, harvestWithDeclared, harvestWithUnreadKinds, kindNotRead, sharedIds,
} from "./harvest.fixtures.ts";
import { assertBefore, assertMentions, assertOmits } from "../../../support/assertions/text.ts";
import { WORKSPACE } from "../../../../src/shared/domain/vfs.ts";

describe("edgeEndpointToPath", () => {
  for (const c of ENDPOINTS) {
    it(c.name, () => {
      // Arrange
      const { endpoint } = c;

      // Act
      const path = edgeEndpointToPath(endpoint);

      // Assert
      strictEqual(path, c.path);
    });
  }
});

describe("isTestPackage", () => {
  for (const c of TEST_PACKAGE_CASES) {
    it(`tells ${c.name} ${c.test ? "is" : "is not"} a package of tests`, () => {
      // Arrange
      const { name } = c;

      // Act
      const test = isTestPackage(name);

      // Assert
      strictEqual(test, c.test);
    });
  }
});

describe("rankPackages", () => {
  it("puts the code before the tests, the largest first, the index's order between equals", () => {
    // Arrange
    const entries = L1_ENTRIES;

    // Act
    const ranked = rankPackages(entries);

    // Assert
    deepStrictEqual(ranked.map((p) => p.fqn), L1_RANKED);
  });
});

describe("displayFqn", () => {
  for (const c of DISPLAY_CASES) {
    it(c.name, () => {
      // Arrange
      const { fqn } = c;

      // Act
      const shown = displayFqn(fqn);

      // Assert
      strictEqual(shown, c.shown);
    });
  }
});

describe("entryPackages", () => {
  it("keeps the code packages with an entry module that no package of code depends on, tests aside", () => {
    // Arrange
    const scanned = HOSTED;

    // Act
    const entries = entryPackages(scanned);

    // Assert
    deepStrictEqual(entries.map((p) => p.fqn), HOSTED_ENTRIES);
  });

  it("keeps a package that starts a process when only packages that start one depend on it, and drops one a library depends on", () => {
    // Arrange
    const scanned = HOSTS;

    // Act
    const entries = entryPackages(scanned);

    // Assert
    deepStrictEqual(entries.map((p) => p.fqn), HOSTS_ENTRIES);
  });
});

describe("startsProcess", () => {
  for (const c of PROCESS_CASES) {
    it(c.name, () => {
      // Arrange
      const pkg = readPackage("P", [], c.module);

      // Act
      const starts = startsProcess(pkg);

      // Assert
      strictEqual(starts, c.starts);
    });
  }
});

describe("selectPackages", () => {
  it("keeps a small entry package among the largest ones", () => {
    // Arrange
    const { ranked, scanned } = rankedWithSmallHost(20);

    // Act
    const selected = selectPackages(ranked, scanned, 15);

    // Assert
    deepStrictEqual(selected, [...ranked.slice(0, 14), ranked[19]].map((p) => p.fqn));
  });

  it(`keeps ${MAX_ENTRY_PACKAGES} entry packages at most before the largest`, () => {
    // Arrange
    const scanned = Array.from({ length: 10 }, (_, i) => readPackage(`h${i}`, [], i >= 3));
    const ranked = scanned.map((p) => ({ fqn: p.fqn, name: p.name, kind: "package", children: 1 }));

    // Act
    const selected = selectPackages(ranked, scanned, 8);

    // Assert
    deepStrictEqual(selected, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ranked[i].fqn));
  });
});

describe("selectPackages over several repositories", () => {
  it("gives each repository its turn, its entry package first, so that the largest does not fill the summaries alone", () => {
    // Arrange
    const { ranked, scanned, repositories } = rankedAcrossRepositories();

    // Act
    const selected = selectPackages(ranked, scanned, 6, repositories);

    // Assert
    deepStrictEqual(selected, ["big0", "big1", "big2", "loose", "small0", "small2"].map((n) => `${WORKSPACE}::${n}`));
  });

  it("gives the packages in no repository a turn of their own, after the repositories'", () => {
    // Arrange
    const { ranked, scanned, repositories } = rankedAcrossRepositories();

    // Act
    const selected = selectPackages(ranked, scanned, 3, repositories);

    // Assert
    deepStrictEqual(selected, ["big0", "loose", "small2"].map((n) => `${WORKSPACE}::${n}`));
  });

  it(`keeps ${MAX_ENTRY_PACKAGES} entry packages in all however many repositories share them`, () => {
    // Arrange
    const { ranked, scanned, repositories, hosts } = rankedAcrossThreeRepositories();

    // Act
    const selected = selectPackages(ranked, scanned, 6, repositories);

    // Assert
    strictEqual(selected.filter((fqn) => hosts.includes(fqn)).length, MAX_ENTRY_PACKAGES);
  });
});

describe("packageCycles", () => {
  it("names each cycle between the packages read, outside packages ignored", () => {
    // Arrange
    const scanned = CYCLIC;

    // Act
    const cycles = packageCycles(scanned);

    // Assert
    deepStrictEqual(cycles, CYCLIC_CYCLES);
  });
});

describe("rankExports", () => {
  it("lists the types and functions before their members, the index's order within a depth", () => {
    // Arrange
    const exports = EXPORTS_IN_INDEX_ORDER;

    // Act
    const ranked = rankExports(exports);

    // Assert
    deepStrictEqual(ranked, EXPORTS_RANKED);
  });
});

describe("renderHarvest", () => {
  it("renders a summarized package with its size, entry points and exports, types first", () => {
    // Arrange
    const input = { packages: [PACKAGE], unsummarized: [], scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "## Packages (1 in the index; 1 summarized: the entry packages, then the largest, test packages last; 6 symbol(s) in them)",
      "### `workspace` — 3 file(s), 6 symbol(s)",
      "Entry points: `src/index.ts`",
      "Public exports (2 of the 2 the index returned):\n- `src/types.ts::Order`\n- `src/types.ts::Order.total`",
    ]);
  });

  it("renders module edges as paths, never as node IDs", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["- src/index.ts → src/math.ts"]);
    assertOmits(harvest, ["#module@"]);
  });

  it(`lists ${MAX_EXPORTS_PER_PACKAGE} exports of a package at most, and says how many it returned`, () => {
    // Arrange
    const input = { packages: [packageExporting(50)], unsummarized: [], scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [`Public exports (${MAX_EXPORTS_PER_PACKAGE} of the 50 the index returned)`, "/w/f19.ts::S19"]);
    assertOmits(harvest, ["/w/f20.ts::S20"]);
  });

  it("names the packages not summarized, with their modules, and counts them in the total", () => {
    // Arrange
    const input = { packages: [PACKAGE], unsummarized: mapPackages(2), scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["(3 in the index;", "## Other packages (not summarized)\n- `/w/p0` — 4 module(s)\n- `/w/p1`"]);
  });

  it("says the index holds at least the packages counted when the map reached the entries it was asked for", () => {
    // Arrange
    const input = { packages: [PACKAGE], unsummarized: mapPackages(4), scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 5 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["## Packages (at least 5 in the index;"]);
  });

  it(`names ${MAX_LISTED_PACKAGES} packages not summarized at most, and says how many it left out`, () => {
    // Arrange
    const input = { packages: [], unsummarized: mapPackages(MAX_LISTED_PACKAGES + 5), scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [`… 5 more package(s) omitted (cap ${MAX_LISTED_PACKAGES}).`]);
    assertOmits(harvest, [`/w/p${MAX_LISTED_PACKAGES}\``]);
  });

  it("says the module graph is a sample when it reached the modules it was asked for", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: SAMPLED_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["A sample: the first 200 modules in the index's order, not the whole graph"]);
  });

  it("leaves the edges of a sampled module graph out", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: SAMPLED_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertOmits(harvest, ["src/index.ts → "]);
  });

  it("says nothing of a sample when the module graph is below its cap", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertOmits(harvest, ["A sample"]);
  });

  it("flags the cycles of the whole module graph, and says the index does not name their modules, on a runtime that only counts them", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: { ...MODULE_GRAPH, cycleCount: 2 }, graphCap: 200, mapCap: 1000 };

    // Act
    const cyclic = renderHarvest(input);

    // Assert
    assertMentions(cyclic, ["Cycles in the whole module graph: 2 ⚠ — the index counts them, it does not name their modules."]);
  });

  it("names the modules of each cycle of the module graph, the largest first (Orkeon #272)", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: NAMED_CYCLES_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["- 4 modules: `src/a.ts`, `src/b.ts`, `src/c.ts`, and 1 more\n- 2 modules: `src/d.ts`, `src/e.ts`"]);
  });

  it("says how many of the module cycles are named when the index cut their list", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: NAMED_CYCLES_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["Cycles in the whole module graph: 5 ⚠ (the 2 largest named):"]);
  });

  it("names the module cycles of a sampled graph too, since they cover the whole graph", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: { ...NAMED_CYCLES_GRAPH, nodeCount: 200 }, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["A sample: the first 200 modules", "- 2 modules: `src/d.ts`, `src/e.ts`"]);
  });

  it("lists the entry packages with their entry modules", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: HOSTED, moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["## Entry packages (L1)", "- `Cli` — `src/Cli/index.ts`\n- `Tool` — `src/Tool/index.ts`"]);
  });

  it("lists the dependencies of every package read", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: HOSTED, moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["## Package dependencies (L1)", "- `Api` → `Core`\n- `Cli` → `Core`, `Api`", "No cycle between packages."]);
  });

  it("names the cycles between packages as risks", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: CYCLIC, moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["2 cycle(s) between packages ⚠:\n- `A` → `B` → `C` → `A`\n- `E` → `F` → `E`"]);
  });

  it("says which packages were not read for their dependencies and entry points", () => {
    // Arrange
    const input = { packages: [], unsummarized: mapPackages(3), scanned: HOSTED.slice(0, 2), moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["Read from the 2 largest packages; the 1 other(s) were not read"]);
  });

  it("gives the edge count of a sampled module graph apart from the cycles of the whole graph", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: { ...SAMPLED_GRAPH, edgeCount: 260, cycleCount: 8 }, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["260 edge(s) between them, left out", "Cycles in the whole module graph: 8 ⚠"]);
  });

  it("says the paths are relative to the checkout", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: [], moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [`Paths are relative to the checkout (${WORKSPACE})`]);
  });
});

describe("renderHarvest over several repositories", () => {
  it("names each repository with the packages read and summarized in it, and the packages in none", () => {
    // Arrange
    const input = harvestAcrossRepositories();

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "## Repositories\nThe checkout is no repository itself: 2 of its top folders are",
      "- `api` — 2 package(s) read, 1 summarized\n- `platform` — 2 package(s) read, 0 summarized\n" +
      "- Outside the repositories, or across several: `convert`",
    ]);
  });

  it("names a repository none of whose packages was read, and says so", () => {
    // Arrange
    const input = { ...harvestAcrossRepositories(), repositoryFolders: ["api", "platform", "web"] };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "3 of its top folders are",
      "- `platform` — 2 package(s) read, 0 summarized\n- `web` — none of its packages read\n",
    ]);
  });

  it("names apart the packages whose repository is unknown, the index naming none of their files", () => {
    // Arrange
    const base = harvestAcrossRepositories();
    const input = { ...base, scanned: [...base.scanned, readPackage("Generated")] };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "- Outside the repositories, or across several: `convert`\n" +
      "- Repository unknown, the index names none of their files: `Generated`",
    ]);
  });

  it("lists what crosses from a repository to another, package by package", () => {
    // Arrange
    const input = harvestAcrossRepositories();

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "## Dependencies between repositories",
      "- `api` → `platform`: `Api` → `Platform.Sdk`, `Platform.Models`; `Api.Tests` → `Platform.Sdk`",
    ]);
  });

  it("says so when nothing crosses between the repositories", () => {
    // Arrange
    const input = { ...harvestAcrossRepositories(), scanned: [readPackage("Api"), readPackage("Platform.Sdk")] };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["No package of a repository depends on a package of another."]);
  });

  it("names the repository of a package summarized, of an entry package and of a package only listed", () => {
    // Arrange
    const input = harvestAcrossRepositories();

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "### `Api` (repository `api`) — 2 file(s), 4 symbol(s)",
      "- `Api` (repository `api`) — `src/Api/Program.cs`",
      "- `Platform.Sdk` (repository `platform`) — 3 module(s)",
      "- `convert` — 3 module(s)",
    ]);
  });

  it("puts the repositories before the packages", () => {
    // Arrange
    const input = harvestAcrossRepositories();

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertBefore(harvest, "## Dependencies between repositories", "## Packages (");
  });

  it("says nothing of repositories in an ordinary checkout", () => {
    // Arrange
    const input = { ...harvestAcrossRepositories(), repositories: new Map<string, string>() };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertOmits(harvest, ["## Repositories", "## Dependencies between repositories", "(repository"]);
  });

  it("says a package that starts a process stays an entry package under the packages that start one too", () => {
    // Arrange
    const input = { packages: [], unsummarized: [], scanned: HOSTS, moduleGraph: MODULE_GRAPH, graphCap: 200, mapCap: 1000 };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["one with a main or program module stays an entry package when only packages that have one too depend on it"]);
  });
});

describe("renderHarvest of the external dependencies shared between repositories", () => {
  it("lists an external dependency two repositories import, with the modules of each, after what crosses", () => {
    // Arrange
    const input = harvestWithExternals([
      readImports("api", ["ext::dotnet::Newtonsoft.Json"]), readImports("platform", ["ext::dotnet::Newtonsoft.Json"]),
    ]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "## External dependencies shared between repositories\n",
      "Read from every module of `api`, `platform`.\n" +
      "- `Newtonsoft.Json` (dotnet) — `api` (1 module(s)), `platform` (1 module(s))",
    ]);
    assertBefore(harvest, "## Dependencies between repositories", "## External dependencies shared between repositories");
  });

  it("leaves out an external dependency one repository alone imports", () => {
    // Arrange
    const input = harvestWithExternals([
      readImports("api", ["ext::dotnet::Newtonsoft.Json", "ext::dotnet::Dapper"]),
      readImports("platform", ["ext::dotnet::Newtonsoft.Json"]),
    ]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertOmits(harvest, ["Dapper"]);
  });

  it(`lists ${MAX_SHARED_EXTERNALS} at most, and says how many it left out`, () => {
    // Arrange
    const ids = sharedNamespaces(MAX_SHARED_EXTERNALS + 2);
    const input = harvestWithExternals([readImports("api", ids), readImports("platform", ids)]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      `- \`Shared.N${MAX_SHARED_EXTERNALS - 1}\` (dotnet)`,
      `… 2 more external dependency(ies) omitted (cap ${MAX_SHARED_EXTERNALS}).`,
    ]);
    assertOmits(harvest, [`Shared.N${MAX_SHARED_EXTERNALS}`]);
  });

  it("says a repository whose modules the index cut was read in part", () => {
    // Arrange
    const input = harvestWithExternals([
      readImports("api", ["ext::npm::react"], true), readImports("platform", ["ext::npm::react"]),
    ]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "Read from every module of `platform`. Read from the first 200 modules of `api` only, in the index's order: " +
      "the imports of their other modules are not here.",
    ]);
  });

  it("says a repository the index did not answer for was not read", () => {
    // Arrange
    const input = harvestWithExternals([readImports("api", ["ext::npm::react"]), { repository: "platform", imports: null }]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["Not read for `platform`: the index did not answer."]);
  });

  it("names the platform's own apart, after the others", () => {
    // Arrange
    const ids = ["ext::dotnet::System.Linq", "ext::dotnet::Newtonsoft.Json"];
    const input = harvestWithExternals([readImports("api", ids), readImports("platform", ids)]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["`System.Linq` (dotnet) in 2 repositories"]);
    assertBefore(harvest, "- `Newtonsoft.Json` (dotnet)", "Of the platform, apart (dotnet `System` and `Microsoft`");
  });

  it("says so when the repositories share no external dependency", () => {
    // Arrange
    const input = harvestWithExternals([readImports("api", ["ext::npm::react"]), readImports("platform", [])]);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["None: no external dependency is imported by two repositories or more."]);
  });

  it("says nothing of external dependencies in an ordinary checkout", () => {
    // Arrange
    const input = { ...harvestWithExternals([]), repositories: new Map<string, string>() };

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertOmits(harvest, ["## External dependencies"]);
  });
});

describe("renderHarvest of the packages declared by several repositories", () => {
  it("lists an id two repositories declare, with the version each writes, after what crosses", () => {
    // Arrange
    const input = harvestWithDeclared({ Api: csproj(["Serilog", "3.1.1"]), "Platform.Sdk": csproj(["Serilog", "3.1.1"]) });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "## Packages declared by several repositories\n",
      "Read from all 5 packages.\n- `Serilog` (NuGet) — `api` `3.1.1`, `platform` `3.1.1`",
    ]);
    assertBefore(harvest, "## Dependencies between repositories", "## Packages declared by several repositories");
  });

  it("marks an id whose versions differ between the repositories, and lists it first", () => {
    // Arrange
    const input = harvestWithDeclared({
      Api: csproj(["Dapper", "2.1.35"], ["Serilog", "3.1.1"]), "Platform.Sdk": csproj(["Dapper", "2.1.35"], ["Serilog", "4.0.0"]),
    });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["- `Serilog` (NuGet) ⚠ versions differ — `api` `3.1.1`, `platform` `4.0.0`"]);
    assertBefore(harvest, "- `Serilog` (NuGet)", "- `Dapper` (NuGet)");
  });

  it("gives every version the packages of one repository write", () => {
    // Arrange
    const input = harvestWithDeclared({
      Api: csproj(["Serilog", "3.1.1"]), "Platform.Sdk": csproj(["Serilog", "3.1.1"]), "Platform.Models": csproj(["Serilog", "4.0.0"]),
    });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["- `Serilog` (NuGet) ⚠ versions differ — `api` `3.1.1`, `platform` `3.1.1` and `4.0.0`"]);
  });

  it("says a repository's version is not read, marked apart from a difference", () => {
    // Arrange
    const input = harvestWithDeclared({ Api: { dependencies: [{ name: "Serilog" }] }, "Platform.Sdk": csproj(["Serilog", "3.1.1"]) });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["- `Serilog` (NuGet) · a version not read — `api` (no version read), `platform` `3.1.1`"]);
  });

  it("says a version is not read beside the one read in the packages of one repository", () => {
    // Arrange
    const input = harvestWithDeclared({
      Api: csproj(["Serilog", "3.1.1"]), "Api.Tests": { dependencies: [{ name: "Serilog" }] },
      "Platform.Sdk": csproj(["Serilog", "3.1.1"]),
    });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["- `Serilog` (NuGet) · a version not read — `api` `3.1.1` and (no version read), `platform` `3.1.1`"]);
  });

  it("lists an id that names a package of the index when its versions differ, and says it is one", () => {
    // Arrange
    const sdk = (version: string) => ({ name: "Platform.Sdk", version, fqn: `${WORKSPACE}::Platform.Sdk` });
    const input = harvestWithDeclared({ Api: { dependencies: [sdk("1.2.0")] }, "Platform.Models": { dependencies: [sdk("1.1.0")] } });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "- `Platform.Sdk` (NuGet, a package of the index) ⚠ versions differ — `api` `1.2.0`, `platform` `1.1.0`",
    ]);
  });

  it("says nothing was compared when no package's manifest was read", () => {
    // Arrange
    const unread = { dependencies: [], note: kindNotRead("pyproject") };
    const input = harvestWithDeclared({
      Api: unread, "Api.Tests": unread, "Platform.Sdk": unread, "Platform.Models": unread, convert: unread,
    });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, ["Read from all 5 packages.\nNothing compared: no package's manifest was read.\n"]);
  });

  it("says none holds among the manifests read alone, and names the repositories none of whose manifests was", () => {
    // Arrange
    const unread = { dependencies: [], note: kindNotRead("pyproject") };
    const input = harvestWithDeclared({ "Platform.Sdk": unread, "Platform.Models": unread });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "None among the manifests read (3 of 5 packages): no package id is declared by two of their repositories or " +
      "more.\nNo manifest read in `platform`: what is declared there is not compared.",
    ]);
  });

  it(`lists ${MAX_SHARED_DECLARED} at most, and says how many it left out`, () => {
    // Arrange
    const ids = sharedIds(MAX_SHARED_DECLARED + 2);
    const input = harvestWithDeclared({ Api: csproj(...ids), "Platform.Sdk": csproj(...ids) });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      `- \`Shared.P${MAX_SHARED_DECLARED - 1}\` (NuGet)`,
      `… 2 more declared package(s) omitted (cap ${MAX_SHARED_DECLARED}).`,
    ]);
    assertOmits(harvest, [`Shared.P${MAX_SHARED_DECLARED}`]);
  });

  it("leaves out an id that names a package of the index at one version, and says how many", () => {
    // Arrange
    const models = { name: "Platform.Models", version: "1.0.0", fqn: `${WORKSPACE}::Platform.Models` };
    const input = harvestWithDeclared({ Api: { dependencies: [models] }, "Platform.Sdk": { dependencies: [models] } });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "None: no package id is declared by two repositories or more.\n" +
      "Left out: 1 id(s) declared by two repositories or more, at one version read wherever they are declared, that " +
      "name a package of the index. The use of such a package is not read from a manifest: a C# file that imports " +
      "one of its namespaces and names a type of it is a dependency between repositories, whatever the " +
      "PackageReference or ProjectReference items say; an npm import by its name stays an external dependency, " +
      "never one between repositories.",
    ]);
  });

  it("lists an id that names a package of the index when a version of it is not read, marked so", () => {
    // Arrange
    const models = { name: "Platform.Models", fqn: `${WORKSPACE}::Platform.Models` };
    const input = harvestWithDeclared({
      Api: { dependencies: [{ ...models, version: "1.0.0" }] }, "Platform.Sdk": { dependencies: [models] },
    });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "- `Platform.Models` (NuGet, a package of the index) · a version not read — `api` `1.0.0`, " +
      "`platform` (no version read)",
    ]);
  });

  it("says each reason of the manifests' reads once, with how many packages gave it and the first path", () => {
    // Arrange
    const pyproject = kindNotRead("pyproject");
    const input = harvestWithDeclared({
      "Api.Tests": { dependencies: [], note: pyproject }, "Platform.Models": { dependencies: [], note: pyproject },
      "Platform.Sdk": { dependencies: [], note: `manifest ${WORKSPACE}/Platform.Sdk.csproj was not found` },
      Api: { dependencies: [], note: `manifest ${WORKSPACE}/Api.csproj was not found` },
    });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      `Manifests not read, or read in part, for 4 package(s): manifest … was not found (2 package(s), such as ` +
      `\`${WORKSPACE}/Api.csproj\`); ${pyproject} (2 package(s)).`,
    ]);
  });

  it(`quotes ${MAX_DECLARED_NOTES} reasons at most, and says how many more there are`, () => {
    // Arrange
    const input = harvestWithUnreadKinds(MAX_DECLARED_NOTES + 2);

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      `Manifests not read, or read in part, for ${MAX_DECLARED_NOTES + 2} package(s): `,
      `${kindNotRead(`k${MAX_DECLARED_NOTES - 1}`)} (1 package(s)); and 2 more.`,
    ]);
  });

  it("says what packages whose repository is unknown declare is not counted", () => {
    // Arrange
    const input = harvestWithDeclared({ Api: csproj(["Serilog", "3.1.1"]), convert: csproj(["Serilog", "3.1.1"]) });

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertMentions(harvest, [
      "Read from all 5 packages. What 1 package(s) whose repository is unknown declare is not counted.\n" +
      "None: no package id is declared by two repositories or more.",
    ]);
  });

  it("says nothing of declared packages when no manifest was read", () => {
    // Arrange
    const input = harvestAcrossRepositories();

    // Act
    const harvest = renderHarvest(input);

    // Assert
    assertOmits(harvest, ["## Packages declared"]);
  });
});

describe("the synthesis prompts", () => {
  it("asks for the repository of each concept and entry package, and a line per dependency between repositories", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    assertMentions(user, [
      "When the harvest lists repositories, name the repository of each concept and of each entry package",
      "one line per dependency between repositories, naming the packages that carry it",
      "say so when the harvest shows none",
    ]);
  });

  it("asks for a line per declared package whose versions differ, with the versions of each repository", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    assertMentions(user, [
      "When it marks declared packages whose versions differ, give in part 2 one line per such package, with the " +
      "versions of each repository",
    ]);
  });

  it(`bounds the lines of the declared packages whose versions differ to ${MAX_SYNTHESIS_DIFFERING}, the rest counted`, () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    assertMentions(user, [
      `at most ${MAX_SYNTHESIS_DIFFERING} of them, the first the harvest lists, then say how many more it marks`,
    ]);
  });

  it("the system prompt forbids inventing symbols and demands citations as the harvest writes them", () => {
    // Arrange
    const required = ["ONLY from the harvest", "as the harvest writes them"];

    // Act
    const system = SYNTHESIS_SYSTEM;

    // Assert
    assertMentions(system, required);
  });

  it("the user body carries the ask THEN the harvest", () => {
    // Arrange
    const harvest = "# Codebase analysis harvest\nX";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    ok(user.includes("business/domain objects"));
    ok(user.indexOf("business/domain objects") < user.indexOf("# Codebase analysis harvest"));
    ok(user.endsWith("<harvest>\n# Codebase analysis harvest\nX\n</harvest>"), "the harvest is material");
  });

  it("asks to say what the harvest does not hold rather than fill it", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    ok(user.includes("not in the harvest"));
  });

  it("asks for the entry packages and the members of each cycle", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    assertMentions(user, ["the entry packages of the harvest", "naming its members when the harvest does"]);
  });

  it("bounds each part of the synthesis to a line per item, so a large harvest still fits a screen", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    assertMentions(user, [
      "fits on one screen",
      `one line per concept, at most about ${MAX_SYNTHESIS_CONCEPTS} concepts, those with the most symbols first`,
      "one line per dependency group and one line per cycle",
      "one line per entry package",
    ]);
  });

  it("ends with the language to write in when the session sets one", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest, "French");

    // Assert
    ok(user.endsWith("</harvest>\n\nWrite the analysis in French, and \"not in the harvest\" in French too."), "the language closes the ask");
  });

  it("asks for the not-in-the-harvest note in the session's language", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest, "French");

    // Assert
    assertMentions(user, ["\"not in the harvest\" in French too"]);
  });

  it("names no language when the session sets none", () => {
    // Arrange
    const harvest = "X";

    // Act
    const user = buildSynthesisUser(harvest);

    // Assert
    assertOmits(user, ["Write the analysis in"]);
  });

  it("asks to mark inferences", () => {
    // Arrange
    const required = ["word an inference as one"];

    // Act
    const system = SYNTHESIS_SYSTEM;

    // Assert
    assertMentions(system, required);
  });
});
