// The code index, progress and model fakes runAnalyze is tested over.
import { renderHarvest } from "../../../../src/crews/analyze/domain/harvest.ts";
import type { GraphSummary, IndexSummary, PackageSummary } from "../../../../src/shared/domain/code-intel-contract.ts";
import { FakeCodeIndex } from "../../../support/doubles/fake-code-index.ts";
import { FakeFiles } from "../../../support/doubles/fake-files.ts";
import { FakeLlm } from "../../../support/doubles/fake-llm.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { FakeProgress } from "../../../support/doubles/fake-progress.ts";
import { WORKSPACE } from "../../../../src/shared/domain/vfs.ts";

export const GRAPH: GraphSummary = {
  nodes: [{ fqn: "a", name: "a", kind: "module" }],
  edges: [{ from: "/a.ts#module@0", to: "/b.ts#module@0", kind: "1" }],
  nodeCount: 2, edgeCount: 1, cycleCount: 0, cycles: [], cyclesTruncated: false,
};
export const summary = (fqn: string): PackageSummary =>
  ({ fqn, name: fqn, files: 2, symbols: 5, dependencies: [], exports: [`${fqn}/a.ts::F`], entryPoints: [] });

/** An index already built, holding `packageCount` packages of one size; a model answering "the synthesis". */
export function analyzeSetup(packageCount = 1) {
  const index = new FakeCodeIndex();
  index.roots = 1;
  const fqns = Array.from({ length: packageCount }, (_, i) => `pkg.p${i}`);
  index.maps.L1_Package = { entries: fqns.map((fqn) => ({ fqn, name: fqn, kind: "package", children: 3 })), symbolCount: 0 };
  index.graph = GRAPH;
  for (const fqn of fqns) index.packages[fqn] = summary(fqn);
  const files = new FakeFiles();
  const progress = new FakeProgress();
  const llm = new FakeLlm();
  llm.answers = ["the synthesis"];
  const log = new FakeLogger();
  return { index, files, progress, llm, log, fqns, deps: { index, files, progress, llm, log } };
}

/** A checkout that is a folder of two repositories: `big`, `bigCount` packages, the largest, and `small`,
 *  two packages, the second depending on the first package of `big`. Returns the fqns of `small`. */
export function withTwoRepositories(index: FakeCodeIndex, files: FakeFiles, bigCount: number): string[] {
  const inFolder = (folder: string, name: string, dependencies: string[] = []): PackageSummary => ({
    fqn: `${WORKSPACE}::${name}`, name, files: 2, symbols: 5, dependencies, entryPoints: [],
    exports: [`${WORKSPACE}/${folder}/src/${name}/A.cs::A`],
  });
  const big = Array.from({ length: bigCount }, (_, i) => inFolder("big", `Big.P${i}`));
  const small = [inFolder("small", "Small.Core"), inFolder("small", "Small.Api", [big[0].fqn])];
  const all = [...big, ...small];
  index.maps.L1_Package = {
    entries: all.map((p, i) => ({ fqn: p.fqn, name: p.name, kind: "package", children: all.length - i })), symbolCount: 0,
  };
  index.packages = Object.fromEntries(all.map((p) => [p.fqn, p]));
  files.folderListings.set(WORKSPACE, ["big", "small"]);
  for (const folder of ["big", "small"]) files.listings.set(`${WORKSPACE}/${folder}`, [".git", "src"]);
  return small.map((p) => p.fqn);
}

/** The calls for the imports leaving the index of the two repositories of withTwoRepositories, in order. */
export const TWO_REPOSITORIES_EXTERNAL_CALLS = [`externalImports ${WORKSPACE}/big 1000`, `externalImports ${WORKSPACE}/small 1000`];

/** The calls among `calls` that read the imports leaving the index. */
export const externalCalls = (calls: string[]): string[] => calls.filter((c) => c.startsWith("externalImports "));

/** Both repositories of withTwoRepositories import `react`, from one module each. */
export function withSharedReact(index: FakeCodeIndex): void {
  for (const folder of ["big", "small"]) {
    index.externals[`${WORKSPACE}/${folder}`] = {
      edges: [{ from: `${WORKSPACE}/${folder}/src/a.ts#module@0`, to: "ext::npm::react" }], truncated: false,
    };
  }
}

/** The package summary calls of withTwoRepositories(…, 2), each asking what the manifest declares, in order. */
export const TWO_REPOSITORIES_SUMMARY_CALLS = ["Big.P0", "Big.P1", "Small.Core", "Small.Api"]
  .map((name) => `packageSummary ${WORKSPACE}::${name} declared`);

/** The calls among `calls` that read a package summary. */
export const summaryCalls = (calls: string[]): string[] => calls.filter((c) => c.startsWith("packageSummary "));

/** A package of each repository of withTwoRepositories declares Serilog, at its own version. */
export function withSerilogDeclared(index: FakeCodeIndex): void {
  index.declared[`${WORKSPACE}::Big.P0`] = { dependencies: [{ name: "Serilog", version: "3.1.1" }] };
  index.declared[`${WORKSPACE}::Small.Core`] = { dependencies: [{ name: "Serilog", version: "4.0.0" }] };
}

/** The harvest rendered from the packages `fqns` (the first `summarized` of them summarized) and GRAPH. */
export const harvestOf = (fqns: string[], summarized = fqns.length) => renderHarvest({
  packages: fqns.slice(0, summarized).map(summary),
  unsummarized: fqns.slice(summarized).map((fqn) => ({ fqn, name: fqn, kind: "package", children: 3 })),
  scanned: fqns.map(summary),
  moduleGraph: GRAPH,
  graphCap: 200,
  mapCap: 1000,
});

/** The index calls of a raw run over one package. */
export const RAW_RUN_CALLS = [
  "rootCount", "map L1_Package false 1000", "dependencyGraph L2_Module 200", "packageSummary pkg.p0",
];

/** An L1 map in the store's order: a small template folder, the tests, then the code. */
export const UNRANKED_L1 = [
  { fqn: "pkg.templates", name: "templates", kind: "package", children: 1 },
  { fqn: "pkg.Core.Tests", name: "Core.Tests", kind: "package", children: 50 },
  { fqn: "pkg.Core", name: "Core", kind: "package", children: 20 },
];

/** An L1 map of 20 packages, the largest first, whose smallest is a host with an entry module nothing depends on. */
export function withSmallHost(index: FakeCodeIndex): string {
  const fqns = Array.from({ length: 20 }, (_, i) => `pkg.p${i}`);
  index.maps.L1_Package = {
    entries: fqns.map((fqn, i) => ({ fqn, name: fqn, kind: "package", children: 20 - i })), symbolCount: 0,
  };
  for (const fqn of fqns) index.packages[fqn] = summary(fqn);
  const host = fqns[19];
  index.packages[host] = { ...summary(host), entryPoints: [`${host}/Program.cs`] };
  return host;
}

/** The packages summarized from UNRANKED_L1, in order. */
export const RANKED_SUMMARIES = ["packageSummary pkg.Core", "packageSummary pkg.templates", "packageSummary pkg.Core.Tests"];

export const NOTHING_INDEXED = `analyze: indexed 0 file(s) under ${WORKSPACE} — nothing to analyze ` +
  "(no file matches the Tree-sitter adapters' extensions).";

/** The indexing line without the cache and with it (Orkeon #244), over 12 files and 40 nodes. */
export const CACHE_LINES: readonly { readonly name: string; readonly indexed: IndexSummary; readonly line: string }[] = [
  { name: "no cache, a runtime before #244", indexed: { files: 12, nodes: 40, edges: 0, statements: 0, errors: [] },
    line: "info: analyze: indexed 12 file(s), 40 node(s)" },
  { name: "a refresh", indexed: { files: 12, nodes: 40, edges: 0, statements: 0, errors: [], cache: "refreshed", reindexed: 3 },
    line: "info: analyze: indexed 12 file(s), 40 node(s); cache refreshed: 3 changed file(s) reindexed" },
];

/** A parallelism asked as a number or as its text: the indexing gets 4. */
export const PARALLEL_ASKED: readonly { readonly name: string; readonly value: unknown }[] = [
  { name: "the number 4", value: 4 },
  { name: "the text \"4\"", value: "4" },
];

/** No parallelism asked: the runtime's default, without a word. */
export const PARALLEL_ABSENT: readonly { readonly name: string; readonly value: unknown }[] = [
  { name: "none", value: undefined },
  { name: "an empty text", value: "" },
  { name: "null, as the command passes a flag left out", value: null },
  { name: "a blank text", value: "  " },
];

/** A parallelism that is no whole number of at least 1: the runtime's default, and a warning naming the value. */
export const PARALLEL_REFUSED: readonly { readonly name: string; readonly value: unknown; readonly line: string }[] = [
  { name: "zero", value: 0, line: "warn: analyze: --parallel 0 is not a whole number of at least 1, the runtime's default applies" },
  { name: "a negative number", value: -2, line: "warn: analyze: --parallel -2 is not a whole number of at least 1, the runtime's default applies" },
  { name: "a fraction", value: 2.5, line: "warn: analyze: --parallel 2.5 is not a whole number of at least 1, the runtime's default applies" },
  { name: "a text that is no number", value: "x", line: "warn: analyze: --parallel x is not a whole number of at least 1, the runtime's default applies" },
];

/** A rebuild asked as a boolean or as its text. */
export const REBUILD_ASKED: readonly { readonly name: string; readonly value: unknown }[] = [
  { name: "true", value: true },
  { name: "the text \"true\"", value: "true" },
];

/** No rebuild asked, or a value that is not true. */
export const REBUILD_NOT_ASKED: readonly { readonly name: string; readonly value: unknown }[] = [
  { name: "none", value: undefined },
  { name: "false", value: false },
  { name: "the text \"false\"", value: "false" },
  { name: "another text", value: "x" },
];
