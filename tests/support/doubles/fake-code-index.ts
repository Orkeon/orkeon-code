// FakeCodeIndex: the CodeIndex port answering its fields: `roots` (how many the
// index holds), `indexed` (what index() reports), `maps` per level (an unset level
// is empty), `graph`, `packages` per fqn (an unknown fqn summarises as empty),
// `hits` per exact query (an unknown query finds nothing), `sources` per fqn (an
// unknown fqn throws, as the index does), `declared` per fqn (what its manifest declares, joined to the summary
// only when asked; an unknown fqn declares nothing), `impacts` per fqn (an unknown fqn has
// no caller) and `externals` per root (an unknown root imports nothing from
// outside the index).
// A `failure` makes every call throw it, `searchErrors[<query>]` that search alone,
// `graphFailure` dependencyGraph alone and `externalErrors[<root>]` the external
// imports of that root alone. Every call lands in `calls` as "<method> <arguments>".
import type {
  CodeIndex, CodeMap, CodeSearchHit, MapLevel, SymbolLocation,
} from "../../../src/shared/application/ports.ts";
import type {
  DeclaredManifest, ExternalImports, GraphSummary, ImpactSummary, IndexSummary, PackageSummary,
} from "../../../src/shared/domain/code-intel-contract.ts";

export class FakeCodeIndex implements CodeIndex {
  roots = 0;
  indexed: IndexSummary = { files: 0, nodes: 0, edges: 0, statements: 0, errors: [] };
  maps: Record<string, CodeMap> = {};
  graph: GraphSummary = { nodes: [], edges: [], nodeCount: 0, edgeCount: 0, cycleCount: 0, cycles: [], cyclesTruncated: false };
  packages: Record<string, PackageSummary> = {};
  declared: Record<string, DeclaredManifest> = {};
  hits: Record<string, CodeSearchHit[]> = {};
  sources: Record<string, SymbolLocation> = {};
  impacts: Record<string, ImpactSummary> = {};
  failure: Error | null = null;
  searchErrors: Record<string, Error> = {};
  graphFailure: Error | null = null;
  externals: Record<string, ExternalImports> = {};
  externalErrors: Record<string, Error> = {};
  calls: string[] = [];

  record(call: string): void {
    this.calls.push(call);
    if (this.failure) throw this.failure;
  }

  async rootCount(): Promise<number> {
    this.record("rootCount");
    return this.roots;
  }

  async index(root: string, opts?: { parallel?: number; rebuild?: boolean }): Promise<IndexSummary> {
    const parallel = opts?.parallel === undefined ? "" : ` parallel=${opts.parallel}`;
    this.record(`index ${root}${parallel}${opts?.rebuild === true ? " rebuild" : ""}`);
    return this.indexed;
  }

  async map(level: MapLevel, withMetrics: boolean, maxEntries?: number): Promise<CodeMap> {
    this.record(`map ${level} ${withMetrics}${maxEntries === undefined ? "" : ` ${maxEntries}`}`);
    return this.maps[level] ?? { entries: [], symbolCount: 0 };
  }

  async dependencyGraph(scope: MapLevel, maxNodes: number): Promise<GraphSummary> {
    this.record(`dependencyGraph ${scope} ${maxNodes}`);
    if (this.graphFailure) throw this.graphFailure;
    return this.graph;
  }

  async externalImports(root: string, maxNodes: number): Promise<ExternalImports> {
    this.record(`externalImports ${root} ${maxNodes}`);
    const error = this.externalErrors[root];
    if (error) throw error;
    return this.externals[root] ?? { edges: [], truncated: false };
  }

  async packageSummary(fqn: string, opts?: { declared?: boolean }): Promise<PackageSummary> {
    this.record(`packageSummary ${fqn}${opts?.declared === true ? " declared" : ""}`);
    const p = this.packages[fqn] ?? { fqn, name: "", files: 0, symbols: 0, dependencies: [], exports: [], entryPoints: [] };
    return opts?.declared === true ? { ...p, declared: this.declared[fqn] ?? { dependencies: [] } } : p;
  }

  async search(query: string, topK: number): Promise<CodeSearchHit[]> {
    this.record(`search ${query} ${topK}`);
    const error = this.searchErrors[query];
    if (error) throw error;
    return this.hits[query] ?? [];
  }

  async symbolSource(fqn: string): Promise<SymbolLocation> {
    this.record(`symbolSource ${fqn}`);
    const source = this.sources[fqn];
    if (!source) throw new Error(`no symbol ${fqn}`);
    return source;
  }

  async impact(fqn: string, maxDepth: number): Promise<ImpactSummary> {
    this.record(`impact ${fqn} ${maxDepth}`);
    return this.impacts[fqn] ?? { target: fqn, direct: [], transitive: [], byPackage: {} };
  }
}
