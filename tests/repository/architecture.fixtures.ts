// The dependency rule and the runtime-globals rule tests/repository/architecture.test.ts enforces (its header says them in
// words), moved here as they were: the layer tables, the import and global parsers, the rules, and the cases the
// rule tests run them on.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { clockReads } from "./syntax.ts";
import { MIRROR } from "./test-shape.ts";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const GLOBALS = "src/shared/infrastructure/globals.ts";
export const WIRING = "src/shared/infrastructure/orkeon/wiring.ts";
export const INFRASTRUCTURE = "src/shared/infrastructure/";
export const COMMANDS = "src/commands/";
export const COMMANDS_LIB = "src/commands/_lib/";
export const CREW_ENTRY_POINTS = ["crew.ork.ts", "probe.ork.ts"];
export const LAYERS = ["domain", "application", "infrastructure"] as const;
export type Layer = (typeof LAYERS)[number];

export interface Import { from: string; specifier: string; to: string | null }

/** Test code: a test, or the fixtures and assertions files kept beside it. */
export const isTest = (file: string) => [".test.ts", ".fixtures.ts", ".assertions.ts"].some((end) => file.endsWith(end));
export const isMirrored = (file: string) => MIRROR.some((folder) => file.startsWith(folder));
/** Where a file stands in the architecture: a file of the mirror stands where its module does, in src/, so a test
 *  of a domain module is a domain test and a test of commands/_lib/<group>/ belongs to that group. */
export const placeOf = (file: string) => (isMirrored(file) ? `src/${file.slice("tests/".length)}` : file);
/** The checks several test files share, over node:assert alone: a test of any layer may import them. */
export const SHARED_ASSERTIONS = "tests/support/assertions/";
export const SHARED_ASSERTIONS_RULE = "tests/support/assertions/ imports node: built-ins only: a shared check serves every layer";
export const isCrewEntryPoint = (file: string) => CREW_ENTRY_POINTS.includes(posix.basename(file));
export const isCommandEntryPoint = (file: string) => file.endsWith(".cmd.ts");
export const isEntryPoint = (file: string) => isCommandEntryPoint(file) || isCrewEntryPoint(file);
export const edge = (from: string, to: string) => `${from} -> ${to}`;

/** The innermost layer folder a file sits in, or null (entry points, commands/_lib). */
export function layerOf(file: string): Layer | null {
  const segments = file.split("/");
  for (let i = segments.length - 2; i >= 0; i--) {
    const layer = LAYERS.find((l) => l === segments[i]);
    if (layer) return layer;
  }
  return null;
}

/** Every module specifier a source names, in order. */
export function specifiersOf(fileName: string, text: string): string[] {
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      out.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0];
      out.push(arg && ts.isStringLiteralLike(arg) ? arg.text : `<computed: ${arg?.getText() ?? ""}>`);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      out.push(node.argument.literal.text);
    } else if (ts.isExternalModuleReference(node) && ts.isStringLiteral(node.expression)) {
      out.push(node.expression.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true));
  return out;
}

export function sourceFiles(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(posix.join(ROOT, dir)).sort()) {
    if (e.startsWith(".") || e === "node_modules") continue;
    const rel = posix.join(dir, e);
    if (statSync(posix.join(ROOT, rel)).isDirectory()) sourceFiles(rel, acc);
    else if (rel.endsWith(".ts") && !rel.endsWith(".d.ts")) acc.push(rel);
  }
  return acc;
}

/** The repository file a relative specifier names; a missing extension is tried with .ts. */
export function resolveImport(from: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const target = posix.normalize(posix.join(posix.dirname(from), specifier));
  for (const candidate of [target, `${target}.ts`]) {
    const abs = posix.join(ROOT, candidate);
    if (existsSync(abs) && statSync(abs).isFile()) return candidate;
  }
  return null;
}

/** The sources the rules are read on: src/, the tests that mirror it under tests/, and the shared checks of tests/,
 *  which serve every layer. */
export function readSources(): Map<string, string> {
  const mirror = MIRROR.flatMap((folder) => sourceFiles(folder.slice(0, -1)));
  const files = [...sourceFiles("src"), ...mirror, ...sourceFiles(SHARED_ASSERTIONS.slice(0, -1))];
  return new Map(files.map((file) => [file, readFileSync(posix.join(ROOT, file), "utf-8")]));
}

/** Every source of src/ and tests/, by repository path: what the fixtures rule is read on. */
export function readAllSources(): Map<string, string> {
  const files = [...sourceFiles("src"), ...sourceFiles("tests")];
  return new Map(files.map((file) => [file, readFileSync(posix.join(ROOT, file), "utf-8")]));
}

export function collectImports(sources: ReadonlyMap<string, string>): Import[] {
  return [...sources].flatMap(([from, text]) =>
    specifiersOf(from, text).map((specifier) => ({
      from,
      specifier,
      to: resolveImport(from, specifier),
    })),
  );
}

export const LIB_RULE = "commands/_lib/ never imports shared/infrastructure/: the entry point hands it the ports";
export const APPLICATION_RULE = "application imports domain and application only: the runtime comes in through a port";
export const COMMAND_CREWS_RULE = "a *.cmd.ts never imports crews/*/domain nor crews/*/application: a use case of commands/_lib/ does";
const CREW_INNER = /^src\/crews\/[^/]+\/(domain|application)\//u;
export const LIB_GROUP_RULE = "a commands/_lib/<group>/ imports its own group or the root of commands/_lib/ only";
export const COMMAND_GROUP_RULE = "a *.cmd.ts calls the use cases of its own group: commands/_lib/<group>/ or the root of commands/_lib/";
const LIB_GROUP = /^src\/commands\/_lib\/([^/]+)\//u;
const COMMAND_GROUP = /^src\/commands\/([^/]+)\/[^/]+\.cmd\.ts$/u;

/** The rules one import breaks, as messages; empty when it keeps them all. A file of the mirror is judged where
 *  its module stands (placeOf): a test keeps the layer and the group of the module it tests. */
export function brokenRules(imp: Import): string[] {
  if (!imp.specifier.startsWith(".")) {
    return (isTest(imp.from) || imp.from.startsWith(SHARED_ASSERTIONS)) && imp.specifier.startsWith("node:")
      ? []
      : ["runtime code imports relative .ts files only (tests may import node: built-ins)"];
  }
  const broken: string[] = [];
  if (!imp.specifier.endsWith(".ts")) broken.push("a relative import names its .ts file");
  if (imp.to === null) return [...broken, "the import resolves to no file"];
  if (imp.from.startsWith(SHARED_ASSERTIONS)) return [...broken, SHARED_ASSERTIONS_RULE];
  const sharedCheck = isTest(imp.from) && imp.to.startsWith(SHARED_ASSERTIONS);
  const from = placeOf(imp.from);
  const to = placeOf(imp.to);
  const fromLayer = layerOf(from);
  if (fromLayer === "domain" && layerOf(to) !== "domain" && !sharedCheck) broken.push("domain imports domain only");
  const inward = layerOf(to) === "domain" || layerOf(to) === "application";
  if (fromLayer === "application" && !inward && !(isTest(imp.from) && imp.to.startsWith("tests/"))) broken.push(APPLICATION_RULE);
  if ((fromLayer === "domain" || fromLayer === "application") && (to.startsWith(COMMANDS) || isEntryPoint(to))) {
    broken.push("domain and application never import commands/ nor an entry point");
  }
  if (to === GLOBALS && !from.startsWith(INFRASTRUCTURE) && !isCrewEntryPoint(from)) {
    broken.push("only shared/infrastructure/ and the crew entry points import globals.ts");
  }
  if (to.startsWith(INFRASTRUCTURE) && from.startsWith(COMMANDS_LIB)) {
    broken.push(LIB_RULE);
  }
  if (isCommandEntryPoint(from) && CREW_INNER.test(to)) broken.push(COMMAND_CREWS_RULE);
  const toGroup = LIB_GROUP.exec(to)?.[1];
  const fromGroup = LIB_GROUP.exec(from)?.[1];
  if (toGroup !== undefined && fromGroup !== undefined && toGroup !== fromGroup) broken.push(LIB_GROUP_RULE);
  const commandGroup = COMMAND_GROUP.exec(from)?.[1];
  if (toGroup !== undefined && commandGroup !== undefined && toGroup !== commandGroup) broken.push(COMMAND_GROUP_RULE);
  if (imp.to.startsWith("tests/") && !isTest(imp.from)) broken.push("runtime code never imports tests/");
  if (isTest(imp.to) && !isTest(imp.from)) broken.push("runtime code never imports test code (*.test.ts, *.fixtures.ts, *.assertions.ts)");
  return broken;
}

export const CREW_EDGE_RULE =
  "a crew is imported by its own files and commands/_lib/ only: another crew or shared/ needs its edge listed in CREW_EDGES, with its reason (ADR 0056)";

/** An import that reaches a crew from another crew, or from shared/, and why it is allowed. */
export interface CrewEdge { from: string; to: string; why: string }

const CREWS = "src/crews/";
const ORKEON = "src/shared/infrastructure/orkeon/";
/** Every allowed edge, file by file (docs/architecture.md gives them crew by crew): the list is exact, so an edge no
 *  import uses any more leaves it. */
export const CREW_EDGES: readonly CrewEdge[] = [
  ...[
    ["application/run-dev-change.ts", "dev-spec/application/run-dev-spec.ts"],
    ["application/run-dev-change.ts", "dev-spec/application/messages.ts"],
  ].map(([from, to]) => ({ from: `${CREWS}dev-change/${from}`, to: `${CREWS}${to}`, why: "a brief routed as a feature goes on as a spec in the same run" })),
  ...[
    ["crew.ork.ts", "dev-implement/application/run-dev-implement.ts"],
    ["crew.ork.ts", "dev-implement/domain/roles.ts"],
    ["crew.ork.ts", "dev-verify/application/run-dev-verify.ts"],
    ["crew.ork.ts", "dev-verify/domain/auditor-charter.ts"],
  ].map(([from, to]) => ({ from: `${CREWS}dev-batches/${from}`, to: `${CREWS}${to}`, why: "a batch agent of a wave runs the steps, the audit and the close itself" })),
  ...[
    ["application/messages.ts", "dev-implement/domain/markers.ts"],
    ["application/run-dev-batches.ts", "dev-implement/domain/markers.ts"],
    ["application/run-wave.ts", "dev-implement/domain/sheet-edits.ts"],
    ["domain/batch-waves.ts", "dev-implement/domain/step-section.ts"],
    ["domain/batches-budget.ts", "dev-implement/domain/implement-budget.ts"],
  ].map(([from, to]) => ({ from: `${CREWS}dev-batches/${from}`, to: `${CREWS}${to}`, why: "the driver reads a sheet, a budget, a stop and a done mark by the rules of the crew it launches" })),
  { from: `${CREWS}agent-run/crew.ork.ts`, to: `${CREWS}dev-verify/domain/auditor-charter.ts`, why: "the charters it runs are named by the crews that own them" },
  ...["dev-implement/application/run-dev-implement.ts", "dev-implement/application/report-writes.ts",
    "dev-verify/application/run-dev-verify.ts", "dev-verify/domain/auditor-charter.ts"]
    .map((to) => ({ from: `${ORKEON}dev-deps.ts`, to: `${CREWS}${to}`, why: "it builds the ports of both use cases, for their crews and for a batch agent" })),
  ...["explore-parallel.ts", "fan-out-judge.ts", "verify-claims.ts"]
    .map((to) => ({ from: `${ORKEON}explore-parallel-tool.ts`, to: `${CREWS}main-loop/application/${to}`, why: "the adapter that offers the main loop's fan-out as a script tool" })),
];

const crewOf = (file: string): string | null => /^src\/crews\/([^/]+)\//u.exec(file)?.[1] ?? null;

/** Whether a runtime import reaches a crew from outside it. commands/_lib/ launches the crews and reads their domain; a
 *  *.cmd.ts does neither. */
export function reachesACrew(imp: Import): boolean {
  const target = imp.to === null ? null : crewOf(imp.to);
  if (target === null || !imp.from.startsWith("src/") || imp.from.startsWith(COMMANDS_LIB)) return false;
  return crewOf(imp.from) !== target;
}

/** The imports that reach a crew along no listed edge, and the listed edges no import takes. */
export function crewEdgeBreaks(imports: readonly Import[], allowed: readonly CrewEdge[]): { unlisted: string[]; unused: string[] } {
  const taken = new Set(imports.filter(reachesACrew).map((imp) => edge(imp.from, imp.to ?? imp.specifier)));
  const listed = new Set(allowed.map((e) => edge(e.from, e.to)));
  return { unlisted: [...taken].filter((e) => !listed.has(e)), unused: [...listed].filter((e) => !taken.has(e)) };
}

export const PORTS_BARREL = "src/shared/application/ports.ts";
export const PORTS_FOLDER = "src/shared/application/ports/";

/** What the ports barrel misses: a file of ports/ it re-exports from no `export … from "./ports/<x>.ts"`, and a
 *  file such a line names that is not in ports/. `files` are the paths of ports/, from the repository root. */
export function barrelGaps(barrel: string, files: readonly string[]): string[] {
  const named = new Set([...barrel.matchAll(/^export\b[^;]*?\bfrom\s+"\.\/ports\/([^"]+)"/gmu)].map((m) => PORTS_FOLDER + m[1]));
  return [
    ...files.filter((file) => !named.has(file)).map((file) => `${file}: re-exported by no line of ${PORTS_BARREL}`),
    ...[...named].filter((file) => !files.includes(file)).map((file) => `${file}: named by ${PORTS_BARREL}, no such file`),
  ];
}

/** The module a file belongs to: its name up to the first dot (`run-dev-learn.decide.test.ts` is `run-dev-learn`). */
export const moduleOf = (file: string) => posix.basename(file).split(".")[0];
export const FIXTURES_RULE =
  "a <module>.fixtures.ts or .assertions.ts serves the tests of its module only: what several modules share goes under tests/support/";
const isModuleSupport = (file: string) => file.endsWith(".fixtures.ts") || file.endsWith(".assertions.ts");

/** The rule an import of a fixtures or assertions file breaks; null when the importer belongs to the module that
 *  file serves (same folder, same module name). A file of tests/support/ is no module's. */
export function brokenFixturesRule(imp: Import): string | null {
  if (imp.to === null || !isModuleSupport(imp.to) || imp.to.startsWith("tests/support/")) return null;
  const sameModule = posix.dirname(imp.from) === posix.dirname(imp.to) && moduleOf(imp.from) === moduleOf(imp.to);
  return sameModule ? null : FIXTURES_RULE;
}

export const PLACEMENT_RULE = "every runtime file of src/ sits in a layer, or is an entry point, a command use case or a declaration";

/** The rule a runtime file of src/ breaks by where it sits; null when it sits in a layer folder, is an entry point,
 *  a command use case of commands/_lib/ or a declaration (.d.ts). */
export function brokenPlacementRule(file: string): string | null {
  const placed = layerOf(file) !== null || isEntryPoint(file) || file.startsWith(COMMANDS_LIB) || file.endsWith(".d.ts");
  return placed ? null : PLACEMENT_RULE;
}

export const CLOCK_RULE = "every clock read sits in shared/infrastructure/: the rest of src/ takes the Clock port";

export const CREW_HANDOFF_RULE =
  "a crew entry point publishes through publishCrew: a plain `globalThis.crew =` in its text sends the runtime down the " +
  "declarative pipeline, where the budget's contextTokens is refused (CrewHandoffDetector)";

/** The runtime's detector, as its regex reads the entry file's own text: `globalThis` then `.crew =`, not `==`. */
const CREW_HANDOFF = /\bglobalThis\b[^\n;]*?\.crew\s*=(?!=)/;

/** The crew entry points whose text the runtime would read as a declarative handoff, as `<file>: <rule>`. */
export function crewHandoffBreaks(file: string, text: string): string[] {
  if (!isCrewEntryPoint(file) || !CREW_HANDOFF.test(text)) return [];
  return [`${file}: ${CREW_HANDOFF_RULE}`];
}

/** Every clock read of a runtime file outside shared/infrastructure/, as `<file>:<line>: <read>: <rule>`. */
export function clockRuleBreaks(file: string, text: string): string[] {
  if (file.startsWith(INFRASTRUCTURE)) return [];
  return clockReads(file, text, false).map((hit) => `${hit.file}:${hit.line}: ${hit.what}: ${CLOCK_RULE}`);
}

/** The runtime globals: who may use them, and the rule a use elsewhere breaks. */
export const RUNTIME_GLOBALS: ReadonlyArray<{ names: readonly string[]; allowedIn: (file: string) => boolean; rule: string }> = [
  {
    names: ["require"],
    allowedIn: () => false,
    rule: "no require(): the sources are ES modules bundled by esbuild",
  },
  {
    names: ["tools", "agentBuilder", "crewBuilder", "toolBuilder", "rag", "llm", "inputs"],
    allowedIn: (file) => file.startsWith(INFRASTRUCTURE) || isCrewEntryPoint(file),
    rule: "only shared/infrastructure/ and the crew entry points read the runtime globals (a port, or globals.ts)",
  },
  {
    names: ["defineCommand", "defineAsyncCommand"],
    allowedIn: isCommandEntryPoint,
    rule: "only a *.cmd.ts registers a command",
  },
];
export const GLOBAL_NAMES = new Set(RUNTIME_GLOBALS.flatMap((g) => g.names));

export interface GlobalUse { file: string; line: number; name: string }

/** Whether an identifier stands where a value or a type is named, not where a
 *  property, a member or a label is. */
export function isReference(id: ts.Identifier): boolean {
  const p = id.parent;
  if (ts.isPropertyAccessExpression(p)) return p.expression === id;
  if (ts.isQualifiedName(p)) return p.left === id;
  if (ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return false;
  if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isPropertySignature(p)
    || ts.isMethodDeclaration(p) || ts.isMethodSignature(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p)
    || ts.isEnumMember(p)) && p.name === id) {
    return false;
  }
  if ((ts.isBindingElement(p) || ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) && p.propertyName === id) return false;
  return true;
}

/** An expression without the parentheses, casts and `!` around it. */
export function unwrapped(node: ts.Expression): ts.Expression {
  while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)
    || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) {
    node = node.expression;
  }
  return node;
}

/** `globalThis.<name>` or `globalThis["<name>"]`, through parentheses and casts: the name. */
export function globalThisMember(node: ts.Node): string | null {
  if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return null;
  const name = ts.isPropertyAccessExpression(node)
    ? node.name.text
    : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : null;
  const target = unwrapped(node.expression);
  return name !== null && ts.isIdentifier(target) && target.text === "globalThis" ? name : null;
}

/** Whether a declaration is ambient: under a `declare` modifier, its own or an
 *  enclosing one (`declare const`, `declare global { … }`). */
export function isAmbient(node: ts.Node): boolean {
  for (let n: ts.Node | undefined = node; n !== undefined; n = n.parent) {
    if (ts.canHaveModifiers(n) && ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) return true;
  }
  return false;
}

/**
 * Every use of a runtime global in the sources: an identifier of `names` that
 * nothing in its own file declares, imports or binds, a `globalThis.<name>`, and
 * an ambient declaration of one (`declare const tools`, which would otherwise
 * hide the use behind a local declaration). Each file is resolved alone, without
 * the runtime's typings or the default library, so TypeScript's scoping finds
 * exactly what the file itself does not declare.
 */
export function runtimeGlobalUses(sources: ReadonlyMap<string, string>, names: ReadonlySet<string>): GlobalUse[] {
  const options: ts.CompilerOptions = {
    noLib: true, noResolve: true, types: [], noEmit: true, allowImportingTsExtensions: true,
    moduleDetection: ts.ModuleDetectionKind.Force, target: ts.ScriptTarget.Latest,
  };
  const host: ts.CompilerHost = {
    getSourceFile: (name, target) =>
      sources.has(name) ? ts.createSourceFile(name, sources.get(name)!, target, true) : undefined,
    getDefaultLibFileName: () => "lib.d.ts",
    writeFile: () => {},
    getCurrentDirectory: () => "",
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    fileExists: (name) => sources.has(name),
    readFile: (name) => sources.get(name),
  };
  const program = ts.createProgram([...sources.keys()], options, host);
  const checker = program.getTypeChecker();
  const uses: GlobalUse[] = [];
  for (const file of sources.keys()) {
    const sf = program.getSourceFile(file)!;
    const use = (node: ts.Node, name: string) =>
      uses.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, name });
    const visit = (node: ts.Node): void => {
      const member = globalThisMember(node);
      if (member !== null && names.has(member)) use(node, member);
      if ((ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) && node.name && ts.isIdentifier(node.name)
        && names.has(node.name.text) && isAmbient(node)) {
        use(node, node.name.text);
      }
      if (ts.isIdentifier(node) && names.has(node.text) && isReference(node)) {
        const symbol = ts.isShorthandPropertyAssignment(node.parent)
          ? checker.getShorthandAssignmentValueSymbol(node.parent)
          : checker.getSymbolAtLocation(node);
        if (symbol === undefined) use(node, node.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return uses;
}

/** The rule a use of a runtime global breaks; null when its file may use it (a test of the mirror where its module may). */
export function brokenGlobalRule(use: GlobalUse): string | null {
  const global = RUNTIME_GLOBALS.find((g) => g.names.includes(use.name))!;
  return global.allowedIn(placeOf(use.file)) ? null : global.rule;
}

export function graphOf(imports: Import[]): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  for (const { from, to } of imports) {
    if (to === null) continue;
    const next = graph.get(from) ?? [];
    if (!next.includes(to)) next.push(to);
    graph.set(from, next);
  }
  return graph;
}

/** One path per cycle closed by a back edge of a depth-first walk, as "a -> b -> a". */
export function cyclesOf(graph: Map<string, string[]>): string[] {
  const cycles: string[] = [];
  const done = new Set<string>();
  const stack: string[] = [];
  const walk = (file: string): void => {
    stack.push(file);
    for (const next of graph.get(file) ?? []) {
      const at = stack.indexOf(next);
      if (at >= 0) cycles.push([...stack.slice(at), next].join(" -> "));
      else if (!done.has(next)) walk(next);
    }
    stack.pop();
    done.add(file);
  };
  for (const file of [...graph.keys()].sort()) if (!done.has(file)) walk(file);
  return cycles;
}

// ── The cases the rule tests run ─────────────────────────────────────────────

/** One import of every form the parser reads, and two it must not (a comment, a string). */
export const IMPORT_FORMS_SOURCE = [
  `import { a } from "./a.ts";`,
  `import type { B } from "./b.ts";`,
  `export { c } from "./c.ts";`,
  `export * from "./d.ts";`,
  `// import { x } from "./commented.ts";`,
  `const text = 'import { y } from "./quoted.ts"';`,
  `type E = import("./e.ts").E;`,
  `async function f() { return import("./f.ts"); }`,
  `import g = require("./g.ts");`,
].join("\n");

/** A file and the layer its innermost layer folder gives it. */
export const LAYER_CASES: ReadonlyArray<{ file: string; layer: Layer | null }> = [
  { file: "src/shared/domain/types.ts", layer: "domain" },
  { file: "src/crews/main-loop/application/run-main-loop.ts", layer: "application" },
  { file: GLOBALS, layer: "infrastructure" },
  { file: "src/commands/settings/mode.cmd.ts", layer: null },
  { file: "src/commands/_lib/args.ts", layer: null },
  { file: "src/commands/_lib/settings/mode.ts", layer: null },
  { file: "tests/crews/x/domain/plan.test.ts", layer: "domain" },
  { file: "tests/shared/application/session-io.fixtures.ts", layer: "application" },
  { file: "tests/support/doubles/fake-shell.ts", layer: null },
];

/** A file, and where it stands in the architecture: a file of the tests mirror stands where its module does. */
export const PLACE_CASES: ReadonlyArray<{ file: string; place: string }> = [
  { file: "tests/crews/x/domain/plan.test.ts", place: "src/crews/x/domain/plan.test.ts" },
  { file: "tests/shared/infrastructure/orkeon/shell.fixtures.ts", place: "src/shared/infrastructure/orkeon/shell.fixtures.ts" },
  { file: "tests/commands/_lib/git/commit.assertions.ts", place: "src/commands/_lib/git/commit.assertions.ts" },
  { file: "tests/support/doubles/fake-shell.ts", place: "tests/support/doubles/fake-shell.ts" },
  { file: "tests/repository/version.test.ts", place: "tests/repository/version.test.ts" },
  { file: "src/crews/x/domain/plan.ts", place: "src/crews/x/domain/plan.ts" },
];

/** An import and the rules it breaks, by the behaviour it shows. */
export interface ImportCase { name: string; imp: Import; broken: string[] }

const GLOBALS_RULE = "only shared/infrastructure/ and the crew entry points import globals.ts";
const importOfGlobals = (from: string): Import => ({ from, specifier: "./globals.ts", to: GLOBALS });

/** Who may import globals.ts: the crew entry points and the infrastructure, not a command. */
export const GLOBALS_IMPORT_CASES: readonly ImportCase[] = [
  { name: "lets a crew entry point import globals.ts", imp: importOfGlobals("src/crews/analyze/crew.ork.ts"), broken: [] },
  { name: "lets a probe entry point import globals.ts", imp: importOfGlobals("src/crews/_probe-budget/probe.ork.ts"), broken: [] },
  { name: "lets the wiring of shared/infrastructure/ import globals.ts", imp: importOfGlobals(WIRING), broken: [] },
  { name: "refuses globals.ts to a command entry point", imp: importOfGlobals("src/commands/status/doctor.cmd.ts"), broken: [GLOBALS_RULE] },
  {
    name: "refuses globals.ts to a use case of commands/_lib/, which never imports shared/infrastructure/",
    imp: importOfGlobals("src/commands/_lib/status/doctor.ts"),
    broken: [GLOBALS_RULE, LIB_RULE],
  },
];

/** An adapter imported by a command entry point (allowed) and by a use case of commands/_lib/ (refused). */
export const ADAPTER_IMPORT_CASES: readonly ImportCase[] = [WIRING, "src/shared/infrastructure/orkeon/crew-host.ts"].flatMap((to) => [
  { name: `lets a command import the adapter ${to}`, imp: { from: "src/commands/status/doctor.cmd.ts", specifier: "./x.ts", to }, broken: [] },
  {
    name: `refuses the adapter ${to} to a use case of commands/_lib/`,
    imp: { from: "src/commands/_lib/dispatch.ts", specifier: "./x.ts", to },
    broken: [LIB_RULE],
  },
]);

const CREW_A = "src/crews/a/application/run-a.ts";
const CREW_B = "src/crews/b/domain/b.ts";
const CREW_EDGE: CrewEdge = { from: CREW_A, to: CREW_B, why: "a case" };
const taking = (from: string, to: string): Import => ({ from, specifier: "./x.ts", to });
export const CREW_EDGE_CASES: ReadonlyArray<{
  name: string; imports: readonly Import[]; allowed: readonly CrewEdge[]; unlisted: string[]; unused: string[];
}> = [
  { name: "refuses a crew that imports another along no listed edge", imports: [taking(CREW_A, CREW_B)], allowed: [], unlisted: [edge(CREW_A, CREW_B)], unused: [] },
  {
    name: "refuses another file of the same two crews",
    imports: [taking(CREW_A, CREW_B), taking("src/crews/a/domain/a.ts", CREW_B)], allowed: [CREW_EDGE],
    unlisted: [edge("src/crews/a/domain/a.ts", CREW_B)], unused: [],
  },
  { name: "refuses an adapter that imports a crew along no listed edge", imports: [taking(WIRING, CREW_B)], allowed: [], unlisted: [edge(WIRING, CREW_B)], unused: [] },
  { name: "refuses a command entry point that imports a crew", imports: [taking("src/commands/dev/x.cmd.ts", CREW_B)], allowed: [], unlisted: [edge("src/commands/dev/x.cmd.ts", CREW_B)], unused: [] },
  { name: "lets a listed edge be taken", imports: [taking(CREW_A, CREW_B)], allowed: [CREW_EDGE], unlisted: [], unused: [] },
  { name: "names a listed edge no import takes", imports: [], allowed: [CREW_EDGE], unlisted: [], unused: [edge(CREW_A, CREW_B)] },
  { name: "leaves a crew's own imports alone", imports: [taking("src/crews/b/application/run-b.ts", CREW_B)], allowed: [], unlisted: [], unused: [] },
  { name: "leaves the command use cases and the tests alone", imports: [taking("src/commands/_lib/dev/x.ts", CREW_B), taking("tests/crews/a/application/run-a.test.ts", CREW_B)], allowed: [], unlisted: [], unused: [] },
];

const OUT_OF_COMMANDS_RULE = "domain and application never import commands/ nor an entry point";
const importOf = (from: string, to: string): Import => ({ from, specifier: "./x.ts", to });

/** commands/ and the entry points stay out of domain and application, and only there. */
export const LAYER_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "refuses commands/_lib/ to application",
    imp: importOf("src/crews/main-loop/application/prompts.ts", "src/commands/_lib/args.ts"),
    broken: [APPLICATION_RULE, OUT_OF_COMMANDS_RULE],
  },
  {
    name: "refuses a command entry point to application",
    imp: importOf("src/shared/application/session-io.ts", "src/commands/settings/mode.cmd.ts"),
    broken: [APPLICATION_RULE, OUT_OF_COMMANDS_RULE],
  },
  {
    name: "refuses a crew entry point to domain",
    imp: importOf("src/shared/domain/types.ts", "src/crews/analyze/crew.ork.ts"),
    broken: ["domain imports domain only", OUT_OF_COMMANDS_RULE],
  },
  {
    name: "refuses a probe entry point to domain",
    imp: importOf("src/crews/x/domain/rules.ts", "src/crews/_probe-budget/probe.ork.ts"),
    broken: ["domain imports domain only", OUT_OF_COMMANDS_RULE],
  },
  {
    name: "lets a commands/_lib/ group import the root of commands/_lib/",
    imp: importOf("src/commands/_lib/settings/mode.ts", "src/commands/_lib/args.ts"),
    broken: [],
  },
  {
    name: "lets a crew entry point import its application",
    imp: importOf("src/crews/analyze/crew.ork.ts", "src/crews/analyze/application/run-analyze.ts"),
    broken: [],
  },
];

/** What application may import: domain and application, and its tests tests/ besides; nothing else. */
export const APPLICATION_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "lets application import domain",
    imp: importOf("src/crews/x/application/run-x.ts", "src/shared/domain/types.ts"),
    broken: [],
  },
  {
    name: "lets application import application, a port included",
    imp: importOf("src/crews/x/application/run-x.ts", "src/shared/application/ports.ts"),
    broken: [],
  },
  {
    name: "refuses infrastructure to application",
    imp: importOf("src/crews/x/application/run-x.ts", "src/shared/infrastructure/orkeon/shell.ts"),
    broken: [APPLICATION_RULE],
  },
  {
    name: "refuses to application a file in no layer",
    imp: importOf("src/crews/x/application/run-x.ts", "src/crews/x/helpers.ts"),
    broken: [APPLICATION_RULE],
  },
  {
    name: "refuses infrastructure to an application test as well",
    imp: importOf("tests/crews/x/application/run-x.test.ts", "src/shared/infrastructure/orkeon/shell.ts"),
    broken: [APPLICATION_RULE],
  },
];

/** What a command entry point may import of a crew: nothing of its domain nor of its application. */
export const COMMAND_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "refuses a crew's domain to a command entry point",
    imp: importOf("src/commands/git/commit.cmd.ts", "src/crews/dev-plan/domain/plan-render.ts"),
    broken: [COMMAND_CREWS_RULE],
  },
  {
    name: "refuses a crew's application to a command entry point",
    imp: importOf("src/commands/dev/dev-implement.cmd.ts", "src/crews/dev-implement/application/run-dev-implement.ts"),
    broken: [COMMAND_CREWS_RULE],
  },
  {
    name: "lets a command entry point import its use case of commands/_lib/",
    imp: importOf("src/commands/git/commit.cmd.ts", "src/commands/_lib/git/commit.ts"),
    broken: [],
  },
  {
    name: "lets a command entry point import shared/domain/",
    imp: importOf("src/commands/git/commit.cmd.ts", "src/shared/domain/types.ts"),
    broken: [],
  },
  {
    name: "lets a crew entry point import its crew's application",
    imp: importOf("src/crews/git-commit/crew.ork.ts", "src/crews/git-commit/application/run-git-commit.ts"),
    broken: [],
  },
];

/** The groups of commands/_lib/ stay apart: a group imports its own files and the root of commands/_lib/. */
export const LIB_GROUP_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "lets a commands/_lib/ group import its own group",
    imp: importOf("src/commands/_lib/speech/say.ts", "src/commands/_lib/speech/voice.ts"),
    broken: [],
  },
  {
    name: "lets a commands/_lib/ group import a file outside commands/_lib/",
    imp: importOf("src/commands/_lib/speech/say.ts", "src/shared/domain/prelude.ts"),
    broken: [],
  },
  {
    name: "lets the root of commands/_lib/ import a group",
    imp: importOf("src/commands/_lib/dispatch.ts", "src/commands/_lib/speech/voice.ts"),
    broken: [],
  },
  {
    name: "refuses another commands/_lib/ group to a group",
    imp: importOf("src/commands/_lib/speech/say.ts", "src/commands/_lib/git/commit.ts"),
    broken: [LIB_GROUP_RULE],
  },
];

/** A command entry point calls the use cases of its own group, or of the root of commands/_lib/. */
export const COMMAND_GROUP_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "lets a command entry point import the use cases of its group",
    imp: importOf("src/commands/git/commit.cmd.ts", "src/commands/_lib/git/commit.ts"),
    broken: [],
  },
  {
    name: "lets a command entry point import the root of commands/_lib/",
    imp: importOf("src/commands/git/commit.cmd.ts", "src/commands/_lib/dispatch.ts"),
    broken: [],
  },
  {
    name: "refuses the use cases of another group to a command entry point",
    imp: importOf("src/commands/git/commit.cmd.ts", "src/commands/_lib/speech/say.ts"),
    broken: [COMMAND_GROUP_RULE],
  },
];

/** An import of a fixtures or assertions file, and the rule it breaks (null: the importer is of the same module). */
export const FIXTURES_IMPORT_CASES: ReadonlyArray<{ name: string; imp: Import; rule: string | null }> = [
  {
    name: "lets a test import the fixtures of its module",
    imp: importOf("tests/crews/x/domain/plan.test.ts", "tests/crews/x/domain/plan.fixtures.ts"),
    rule: null,
  },
  {
    name: "lets a facet test import the fixtures of its module",
    imp: importOf("tests/crews/x/application/run-x.decide.test.ts", "tests/crews/x/application/run-x.fixtures.ts"),
    rule: null,
  },
  {
    name: "lets the fixtures of a facet import the fixtures of its module",
    imp: importOf("tests/crews/x/application/run-x.decide.fixtures.ts", "tests/crews/x/application/run-x.fixtures.ts"),
    rule: null,
  },
  {
    name: "lets a test import the assertions of its module",
    imp: importOf("tests/crews/x/domain/plan.test.ts", "tests/crews/x/domain/plan.assertions.ts"),
    rule: null,
  },
  {
    name: "lets any test import the shared fixtures of tests/support/",
    imp: importOf("tests/crews/x/application/run-x.test.ts", "tests/support/fixtures/linked-worktree-files.ts"),
    rule: null,
  },
  {
    name: "refuses the fixtures of a module to the test of another module",
    imp: importOf("tests/crews/x/domain/render.test.ts", "tests/crews/x/domain/plan.fixtures.ts"),
    rule: FIXTURES_RULE,
  },
  {
    name: "refuses the fixtures of a module to the fixtures of another module",
    imp: importOf("tests/crews/x/domain/render.fixtures.ts", "tests/crews/x/domain/plan.fixtures.ts"),
    rule: FIXTURES_RULE,
  },
  {
    name: "refuses the assertions of a module to the test of another module",
    imp: importOf("tests/crews/x/domain/render.test.ts", "tests/crews/x/domain/plan.assertions.ts"),
    rule: FIXTURES_RULE,
  },
  {
    name: "refuses the fixtures of a module to a test of the same name in another folder",
    imp: importOf("tests/crews/y/domain/plan.test.ts", "tests/crews/x/domain/plan.fixtures.ts"),
    rule: FIXTURES_RULE,
  },
];

/** A runtime file of src/, and the rule its place breaks (null: it sits where the architecture puts files). */
export const PLACEMENT_CASES: ReadonlyArray<{ file: string; rule: string | null }> = [
  { file: "src/shared/domain/types.ts", rule: null },
  { file: "src/crews/x/application/run-x.ts", rule: null },
  { file: WIRING, rule: null },
  { file: "src/crews/x/crew.ork.ts", rule: null },
  { file: "src/crews/_probe-budget/probe.ork.ts", rule: null },
  { file: "src/commands/settings/mode.cmd.ts", rule: null },
  { file: "src/commands/_lib/args.ts", rule: null },
  { file: "src/commands/_lib/git/commit.ts", rule: null },
  { file: "src/crews/.orkeon/orkeon.d.ts", rule: null },
  { file: "src/crews/x/helpers.ts", rule: PLACEMENT_RULE },
  { file: "src/commands/settings/mode-view.ts", rule: PLACEMENT_RULE },
  { file: "src/shared/util.ts", rule: PLACEMENT_RULE },
];

/** A runtime file reading the clock or not, and the breaks the clock rule finds in it. */
export const CLOCK_CASES: ReadonlyArray<{ name: string; file: string; text: string; breaks: string[] }> = [
  {
    name: "refuses new Date() to application",
    file: "src/crews/x/application/run-x.ts",
    text: "const at = new Date();",
    breaks: [`src/crews/x/application/run-x.ts:1: new Date(): ${CLOCK_RULE}`],
  },
  {
    name: "refuses Date.now() to domain",
    file: "src/shared/domain/age.ts",
    text: "export const age = (t: number) => Date.now() - t;",
    breaks: [`src/shared/domain/age.ts:1: Date.now(): ${CLOCK_RULE}`],
  },
  {
    name: "refuses a clock read to a use case of commands/_lib/",
    file: "src/commands/_lib/status/status.ts",
    text: "const stamp = String(new Date());",
    breaks: [`src/commands/_lib/status/status.ts:1: new Date(): ${CLOCK_RULE}`],
  },
  {
    name: "lets shared/infrastructure/ read the clock",
    file: WIRING,
    text: "export const orkeonClock = () => new Date();",
    breaks: [],
  },
  {
    name: "lets any file build a date from a value, parse one or compose one",
    file: "src/shared/domain/age.ts",
    text: "const a = new Date(0); const b = Date.parse(s); const c = Date.UTC(2026, 9);",
    breaks: [],
  },
];

const FAKE_SHELL = "tests/support/doubles/fake-shell.ts";
const SHARED_TEXT = "tests/support/assertions/text.ts";

/** tests/ is refused to runtime code, not to a test. */
export const TESTS_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "refuses an import of tests/ from runtime code",
    imp: { from: "src/crews/x/application/run.ts", specifier: "../../../../" + FAKE_SHELL, to: FAKE_SHELL },
    broken: [APPLICATION_RULE, "runtime code never imports tests/"],
  },
  {
    name: "lets a test import tests/",
    imp: { from: "tests/crews/x/application/run.test.ts", specifier: "../../../" + FAKE_SHELL.slice(6), to: FAKE_SHELL },
    broken: [],
  },
  {
    name: "refuses a double to a domain test: a fake implements a port of the application",
    imp: { from: "tests/crews/x/domain/plan.test.ts", specifier: "../../../" + FAKE_SHELL.slice(6), to: FAKE_SHELL },
    broken: ["domain imports domain only"],
  },
  {
    name: "lets a domain test import a shared check",
    imp: { from: "tests/crews/x/domain/plan.test.ts", specifier: "../../../" + SHARED_TEXT.slice(6), to: SHARED_TEXT },
    broken: [],
  },
  {
    name: "lets a shared check import node:assert",
    imp: { from: SHARED_TEXT, specifier: "node:assert", to: null },
    broken: [],
  },
  {
    name: "refuses a relative import to a shared check, which serves every layer",
    imp: { from: SHARED_TEXT, specifier: "../doubles/fake-shell.ts", to: FAKE_SHELL },
    broken: [SHARED_ASSERTIONS_RULE],
  },
];

/** A test of the mirror imports what a test beside its module could: its layer and group are its module's. */
export const MIRROR_IMPORT_CASES: readonly ImportCase[] = [
  {
    name: "lets a domain test of the mirror import its module in src/",
    imp: importOf("tests/crews/x/domain/plan.test.ts", "src/crews/x/domain/plan.ts"),
    broken: [],
  },
  {
    name: "lets a domain test of the mirror import the fixtures of its module",
    imp: importOf("tests/crews/x/domain/plan.test.ts", "tests/crews/x/domain/plan.fixtures.ts"),
    broken: [],
  },
  {
    name: "refuses the shared fixtures of tests/support/ to a domain test of the mirror",
    imp: importOf("tests/crews/x/domain/plan.test.ts", "tests/support/fixtures/linked-worktree-files.ts"),
    broken: ["domain imports domain only"],
  },
  {
    name: "refuses application to a domain test of the mirror",
    imp: importOf("tests/shared/domain/types.test.ts", "src/shared/application/ports.ts"),
    broken: ["domain imports domain only"],
  },
  {
    name: "lets an application test of the mirror import a double",
    imp: importOf("tests/crews/x/application/run-x.test.ts", FAKE_SHELL),
    broken: [],
  },
  {
    name: "refuses the commands/_lib/ group of another module to a test of the mirror",
    imp: importOf("tests/commands/_lib/speech/say.test.ts", "src/commands/_lib/git/commit.ts"),
    broken: [LIB_GROUP_RULE],
  },
  {
    name: "refuses shared/infrastructure/ to a test of a use case of commands/_lib/",
    imp: importOf("tests/commands/_lib/status/doctor.test.ts", "src/shared/infrastructure/orkeon/shell.ts"),
    broken: [LIB_RULE],
  },
  {
    name: "lets a test of shared/infrastructure/ import globals.ts",
    imp: importOf("tests/shared/infrastructure/globals.test.ts", GLOBALS),
    broken: [],
  },
];

/** The runtime globals a file's own scope does not bind, as `<line>:<name>`. */
export const usesIn = (text: string, file = "src/x.ts") => runtimeGlobalUses(new Map([[file, text]]), GLOBAL_NAMES)
  .map((u) => `${u.line}:${u.name}`);

/** A global on each line, read bare, through globalThis, in a shorthand, re-declared or as a type. */
export const UNBOUND_GLOBALS_SOURCE = [
  `tools.shellCommand({ command: "ls" });`,
  `const t = (globalThis as any).tools;`,
  `const b = globalThis["agentBuilder"];`,
  `const o = { tools };`,
  `declare function defineCommand(desc: unknown): void;`,
  `const fs = require("node:fs");`,
  `type T = typeof inputs;`,
  `declare global { const crewBuilder: () => unknown; }`,
  `const d = (globalThis.tools as any)!;`,
].join("\n");

export const UNBOUND_GLOBALS_USES = [
  "1:tools", "2:tools", "3:agentBuilder", "4:tools", "5:defineCommand", "6:require", "7:inputs", "8:crewBuilder",
  "9:tools",
];

/** The names of the globals, each declared, imported or bound by the file, or a member of another object. */
export const BOUND_NAMES_SOURCE = [
  `import { inputs } from "./globals.ts";`,
  `import type { tools as T } from "./x.ts";`,
  `function f(tools: string[], { crewBuilder }: any) { return tools.length + crewBuilder; }`,
  `const g = (require: unknown) => require;`,
  `const ctx = { tools: [], defineCommand: 1 };`,
  `ctx.tools.push(ctx.defineCommand);`,
  `const { tools: renamed } = ctx;`,
  `for (const agentBuilder of []) agentBuilder;`,
  `inputs();`,
  `// tools.shellCommand(...) in a comment, and "tools.x" in a string`,
].join("\n");

/** A use of a global in a file, and the rule it breaks there (null: allowed). */
export const GLOBAL_RULE_CASES: ReadonlyArray<{ name: string; file: string; rule: string | null }> = [
  { name: "tools", file: "src/shared/infrastructure/globals.ts", rule: null },
  { name: "tools", file: "src/crews/_probe-raggable/probe.ork.ts", rule: null },
  { name: "tools", file: "src/commands/status/doctor.cmd.ts", rule: RUNTIME_GLOBALS[1].rule },
  { name: "tools", file: "src/crews/x/application/run-x.ts", rule: RUNTIME_GLOBALS[1].rule },
  { name: "defineCommand", file: "src/commands/settings/fast.cmd.ts", rule: null },
  { name: "defineCommand", file: "src/commands/_lib/settings/session-config.ts", rule: RUNTIME_GLOBALS[2].rule },
  { name: "require", file: "src/shared/infrastructure/globals.ts", rule: RUNTIME_GLOBALS[0].rule },
  { name: "tools", file: "tests/shared/infrastructure/globals.test.ts", rule: null },
  { name: "tools", file: "tests/crews/x/application/run-x.test.ts", rule: RUNTIME_GLOBALS[1].rule },
];
