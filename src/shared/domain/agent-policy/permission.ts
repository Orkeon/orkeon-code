// The main loop's TOOL CATALOGUE and the session's permission rules — pure, no
// IO. Which tool classes a mode offers is the table of mode-policy.ts; this
// module names the tools of each class, adds the extra tools the user configured
// (extra-tools.ts), builds the catalogue, and parses and formats the rules that
// /permissions keeps and the host's permission gate enforces. `plan` and
// `dontAsk` offer no mutating tool, so no write can even be attempted in them;
// `plan` offers the shell for its reads, and its gate refuses the shell's other calls.

import { policyFor } from "./mode-policy.ts";
import type { ToolClass } from "./mode-policy.ts";
import {
  argumentsNotKnown, hasNoArgument, modeDoesNotOffer, noToolARuleMayName, offeredToEveryAct, PLAN_IGNORES_ALLOW_RULES,
  takesNoArgument,
} from "./messages.ts";
import { MAY_ACT_CLAUSE, PLAN_APPROVAL_CLAUSE, READ_ONLY_CLAUSE, SHELL_READS_CLAUSE } from "./prompts.ts";

/** Read-side tools (inspection + the read-only RaggableTree index queries). */
export const READ_TOOLS = [
  "file_read", "directory_read", "directory_search",
  // index_codebase builds a derived graph+cache (no source mutation) so it
  // stays read-side; the rest query it.
  "index_codebase", "index_status",
  "codebase_map", "codebase_search", "symbol_source", "flow_trace",
  // The analysis five (all ToolAccess.Read, probed live 2026-08-06, 14/14):
  // without them the model reconstructs a dependency view one flow_trace at a
  // time — dependency_graph/impact_analysis answer it in one call.
  "dependency_graph", "impact_analysis", "package_summary", "sub_graph", "symbol_detail",
  // Every edge of one kind across the index or under a root, paged (Orkeon #280, ToolAccess.Read like sub_graph).
  "edge_list",
  // RAG (host wired since the hybrid-search work): rag_search reads. rag_ingest is
  // an EDIT (the class below): it writes the knowledge index, never the workspace,
  // and the host gate classifies it so since Orkeon #126 — refused in plan and
  // dontAsk, asked in default — so a read-only turn must not be offered it. Names
  // verified live (/debug-tool-call list, 60 registered) — an act call whose agent
  // names an unknown tool fails.
  "rag_search",
  // Since Orkeon #180 (each declares ToolAccess.Read): files, mounts, the node readers and the graph queries.
  "glob", "grep", "list_mounts", "node_outline", "node_read", "count_pattern",
  "access_cost", "affected_tests", "batch_anchors", "documented_in", "documents_of",
  "structural_search", "incremental_reindex", "statement_query", "complexity_report",
];

/**
 * B-8 — network-read tools: they mutate nothing locally, but they reach OUT.
 *
 * Every name here was verified against the running host (`Object.keys(tools)` in
 * the REPL, 57 registered tools) rather than against the DI source, because
 * `.tools([...])` resolves by name: a name the host does not register fails the
 * agent's act call (UnknownToolError) before the model is asked anything.
 *
 * Two tools the backlog expected are deliberately absent, and their absence is
 * pinned by a test rather than left to be rediscovered:
 *  - `search_tool` — the registered names are `web_search` (needs
 *    AddOrkeonWebSearchTool) and `semantic_search` (needs AddSemanticSearchTool);
 *    the REPL host (Orkeon.ConsoleApp) calls neither, so no search tool exists to
 *    hand over.
 *  - `delegate_work` — NOT registered as IBaseTool anywhere. DelegateWorkTool is
 *    constructed per-agent by AgentDelegationToolsProvider and attached to that
 *    agent's own list; it never enters the DI catalogue the scripting bridge draws
 *    from. "Framework-registered and auto-bridged" holds for http_api, not for it.
 *
 * `browser` (Orkeon #293 as `firefox`, renamed by #481: one tool whatever the engine the host picks) is filed here
 * whatever its action: its reads load pages, and a page load is an outbound request, so `plan` and `dontAsk` go
 * without it although the runtime lets its reads pass in plan.
 *
 * `spawn_agent` is the script host's own tool, appended to every act whatever
 * `.tools([...])` names (naming it there fails the act): it is ruleable
 * (ACT_TOOLS) and never named in a catalogue.
 */
export const NETWORK_READ_TOOLS = ["http_api", "web_scrape", "scrape_element", "browser"];

/** The built-in tools of each class a mode policy grants: each tool is named
 *  once, here or in the lists above, and every other list derives from this table. */
const TOOLS_BY_CLASS: Readonly<Record<ToolClass, readonly string[]>> = {
  read: READ_TOOLS,
  network: NETWORK_READ_TOOLS,
  edit: [
    "file_write", "rag_ingest",
    "edit_file", "node_replace", "node_insert", "node_ensure", "edit_batch", "structural_rewrite",
    // `github` writes with `create_pr` and `create_issue` (its read actions declare a read, Orkeon #219): a tool
    // that can open a pull request belongs to the writing modes. `rag_eval` declares an edit to the gate (Orkeon
    // #223): it re-ingests a corpus into a collection of the knowledge index and writes its reports, so it stays
    // out of the modes that promise nothing changes (tool-access.ts).
    "github", "rag_eval",
  ],
  shell: ["shell_command"],
  extra: [],
  // One tool in two classes: a writing mode is granted it for every call (`shell`), `plan` for the calls it declares
  // a read (Orkeon #494), its gate refusing the others. No mode grants both.
  shellReads: ["shell_command"],
};

/**
 * The chat family (`chat_*`, Orkeon #480, Microsoft Teams first): the host registers it at the pin, but it is offered
 * only when the operator declared one chat account at least (`chat_accounts`, read by launchMainLoop before the turn:
 * ToolFamilies), and to the main loop alone: a sub-agent's charter and the dev crews name their own tools. The six
 * reads are network reads, like `browser`: each one is an outbound request to the chat service, so `plan` and
 * `dontAsk` go without them. The four writes declare an execute whatever the call (no line in tool-access.ts): they
 * join the shell's class, and the gate asks before each one in `default` and `acceptEdits`.
 */
export const CHAT_READ_TOOLS: readonly string[] = [
  "chat_accounts", "chat_list", "chat_read", "chat_search", "chat_members", "chat_meetings",
];

/** The chat family's writes: a post, an edit, a deletion, a reaction. */
export const CHAT_WRITE_TOOLS: readonly string[] = ["chat_send", "chat_edit", "chat_delete", "chat_react"];

/** The chat family: its reads, then its writes. */
export const CHAT_TOOLS: readonly string[] = [...CHAT_READ_TOOLS, ...CHAT_WRITE_TOOLS];

/** The tool families a host offers only on a declaration of its operator's, and whether this session has one. */
export interface ToolFamilies {
  /** One chat account at least is declared (`chat_accounts`): the chat family joins the catalogue. */
  chat: boolean;
}

/** No family declared: what every catalogue but the main loop's is built with. */
export const NO_TOOL_FAMILIES: ToolFamilies = { chat: false };

/** The chat family's tools by the class whose grant offers them. */
const CHAT_TOOLS_BY_CLASS: Partial<Readonly<Record<ToolClass, readonly string[]>>> = {
  network: CHAT_READ_TOOLS,
  shell: CHAT_WRITE_TOOLS,
};

/** Mutating tools — added for every mode except the read-only ones; `plan` offers `shell_command` for its reads alone. */
export const WRITE_TOOLS: readonly string[] = [...TOOLS_BY_CLASS.edit, ...TOOLS_BY_CLASS.shell];

/** What an extra tool may do, as the user declares it in `tools.extra`. */
export type ExtraToolAccess = "read" | "write";

/** A tool the host registers beyond the built-in lists (an MCP server's, a plugin's). */
export interface ExtraTool {
  name: string;
  access: ExtraToolAccess;
}

/** The class an extra tool joins: a `read` one is offered with the local reads,
 *  a `write` one only by the modes whose policy grants `extra`. */
const EXTRA_TOOL_CLASS: Readonly<Record<ExtraToolAccess, ToolClass>> = { read: "read", write: "extra" };

/** Normalise the raw permissionMode input to a string (default "default"). */
export function resolvePermissionMode(raw: any): string {
  return String(raw ?? "default");
}

/** `plan` inspects only; `dontAsk` denies writes without asking (E-3). */
export function isReadOnly(mode: string): boolean {
  return policyFor(mode).readOnly;
}

/**
 * The tool catalogue for a mode: the tools of the classes its policy grants, in
 * order, each class's built-in tools, then those of the declared families
 * (`families`, none by default) that join it, then the extra tools that join it.
 */
export function toolsetFor(
  mode: string, extras: readonly ExtraTool[] = [], families?: ToolFamilies,
): string[] {
  // The default is resolved here, not in the signature: an identifier in default-parameter position trips Jint.
  const chat = (families ?? NO_TOOL_FAMILIES).chat;
  return policyFor(mode).toolClasses.flatMap((c) => [
    ...TOOLS_BY_CLASS[c],
    ...(chat ? CHAT_TOOLS_BY_CLASS[c] ?? [] : []),
    ...extras.filter((t) => EXTRA_TOOL_CLASS[t.access] === c).map((t) => t.name),
  ]);
}

/** Whether the mode offers the shell for the calls it declares a read alone (the `shellReads` class): `plan`. */
export function shellReadsOnly(mode: string): boolean {
  return policyFor(mode).toolClasses.includes("shellReads");
}

/** The permission clause appended to the act() prompt. `planApproval`: the launching command asks the user to
 *  approve the plan once the turn ends (/assistant on a console with panels), so a plan turn is told so; no other
 *  launch promises it. */
export function permissionNote(mode: string, planApproval = false): string {
  const readOnly = shellReadsOnly(mode) ? SHELL_READS_CLAUSE : READ_ONLY_CLAUSE;
  const told = mode === "plan" && planApproval ? `${readOnly} ${PLAN_APPROVAL_CLAUSE}` : readOnly;
  const clause = isReadOnly(mode) ? told : MAY_ACT_CLAUSE;
  return `(Permission mode: ${mode}. ${clause})`;
}

/** The full prompt handed to ctx.llm.act: the user request + permission note. */
export function buildActPrompt(prompt: string, mode: string, planApproval = false): string {
  return `${prompt}\n\n${permissionNote(mode, planApproval)}`;
}

// ── The session's rules: enforced by the host gate, read by the catalogue ──
//
// The host's permission gate (Orkeon's ModePermissionGate) reads the session's
// rules before the mode, at every tool call of the model (act; a command's own
// `tools.*` call is not checked): a deny rule refuses a matching call
// in every mode; an allow rule lets it run without asking in every mode but
// `plan`. A rule covers every call of a tool, or the calls whose argument matches
// a pattern whole, `*` standing for any run of characters. /permissions keeps the
// rules in the session state bag and hands them to the gate
// (shared/application/permission-rules.ts).
//
// The catalogue reads one kind of rule only: a deny that covers EVERY call of a
// tool removes the tool, so the model is not offered a tool whose every call the
// gate would refuse. An argument-scoped deny leaves the tool offered (its other
// calls run), and an allow spares a question, it never hands over a tool the mode
// does not offer: the read-only promise of `dontAsk` rests on that, `plan`'s on its
// gate reading no allow rule as well, since it offers the shell for its reads.

export type RuleEffect = "deny" | "allow";

export interface PermissionRule {
  effect: RuleEffect;
  /** Tool name, e.g. "shell_command". */
  tool: string;
  /** The argument the pattern is read against, e.g. "command"; absent, the rule
   *  covers every call of the tool. Set together with `pattern`. */
  argument?: string;
  /** The text the argument must match whole, `*` for any run of characters, e.g. "npm test*". */
  pattern?: string;
}

/** Tools the host offers to every act whatever `.tools([...])` names (naming one there fails the act):
 *  ruleable, never in a catalogue. */
export const ACT_TOOLS: readonly string[] = ["spawn_agent"];

/** The access a tool Orkeon Code defines declares to the gate (`toolBuilder().access`): `read` runs in every
 *  mode, `execute` is gated as a write (refused in plan and dontAsk, asked in default and acceptEdits). */
export type ScriptToolAccess = "read" | "edit" | "execute";

/**
 * The tools Orkeon Code defines itself (shared/infrastructure/orkeon/script-tools.ts), attached to an agent with
 * `withAutonomousTool`, never named in `.tools([...])`: the gate reads their declared access, and a session rule
 * matches them by name like a built-in, so they are ruleable and in no catalogue. Their own shell calls are not
 * gated by the host: each applies the rules it is given (matchesRule) before it runs one.
 */
export const SCRIPT_TOOLS: ReadonlyArray<{ name: string; access: ScriptToolAccess }> = [
  { name: "run_validation", access: "read" },
  { name: "run_tests", access: "execute" },
  { name: "run_build", access: "execute" },
  // The shared memory's (M-5): the recall reads, the push writes a candidate file (an edit).
  { name: "memory_recall", access: "read" },
  { name: "memory_push", access: "edit" },
  // The main loop's: several read-only explorers at once, so a read, offered in plan and dontAsk as a spawn of the
  // explorer is. A read's result is one the runtime's pruning may cut (Orkeon JsLlmFacade: only `ToolAccess.Read`
  // results are offered), where spawn_agent, a static edit read per call, never is; a script tool declares one static
  // access, so an edit would keep the reports whole but refuse the tool in plan and dontAsk: kept a read
  // (docs/permissions.md, "What each tool declares").
  { name: "explore_parallel", access: "read" },
  // The main loop's: read-only verifiers on the claims of the explorers' reports, a read for the same reasons.
  { name: "verify_claims", access: "read" },
];

/** The main loop's tool that runs several explorers at once (docs/turn.md, "The explorer"). */
export const EXPLORE_PARALLEL_TOOL = "explore_parallel";

/** The main loop's tool that hands claims to read-only verifiers (docs/turn.md, "The verifier"). */
export const VERIFY_CLAIMS_TOOL = "verify_claims";

/** The shared memory's tools, offered to the main loop by mode (scriptToolsFor). */
export const MEMORY_TOOLS: readonly string[] = ["memory_recall", "memory_push"];

/** The tool class whose grant lets a script tool of this access be offered (mode-policy.ts toolClasses). */
const SCRIPT_TOOL_CLASS: Readonly<Record<ScriptToolAccess, ToolClass>> = { read: "read", edit: "edit", execute: "shell" };

/**
 * Which of `names` (script tools a crew builds) the mode offers under the session's rules: those whose declared
 * access the mode's policy grants (`read` always, `edit` with the edit class, `execute` with the shell class), less
 * those a deny rule covers whole. A name that is no script tool is left out. The gate still checks every call.
 */
export function scriptToolsFor(mode: string, names: readonly string[], rules: readonly PermissionRule[] = []): string[] {
  const classes = policyFor(mode).toolClasses;
  const denied = rules.filter((r) => r.effect === "deny" && coversEveryCall(r)).map((r) => r.tool);
  return names.filter((name) => {
    const access = scriptToolAccess(name);
    return access !== undefined && classes.includes(SCRIPT_TOOL_CLASS[access]) && !denied.some((t) => sameToolName(t, name));
  });
}

/** The access `name` declares, when it is one of SCRIPT_TOOLS; undefined otherwise. */
export function scriptToolAccess(name: string): ScriptToolAccess | undefined {
  return SCRIPT_TOOLS.find((tool) => tool.name.toLowerCase() === name.toLowerCase())?.access;
}

/**
 * Every built-in tool a rule may name, and Orkeon Code's own (SCRIPT_TOOLS); the configured extra tools come on top
 * (ruleableTool). The gate matches any name, so a rule on a tool the host does not
 * register would never match anything: naming it is refused instead.
 */
export const RULEABLE_TOOLS: readonly string[] = [
  ...new Set(Object.values(TOOLS_BY_CLASS).flat()), ...CHAT_TOOLS, ...ACT_TOOLS, ...SCRIPT_TOOLS.map((tool) => tool.name),
];

/**
 * The arguments each built-in tool takes, as Orkeon binds them: the properties of
 * its request record in snake_case (ShellCommandRequest.WorkingDirectory →
 * `working_directory`), or the parameters it declares (rag_search, rag_ingest). The
 * gate folds a rule's argument and a call's keys alike (Orkeon #506), so a rule on a
 * name that folds to none of them never matches a call: /permissions refuses it, and
 * takes an argument in the tool's own spelling only.
 */
export const TOOL_ARGUMENTS: Readonly<Record<string, readonly string[]>> = {
  file_read: ["path", "encoding", "max_length", "use_raggable_cache", "offset", "limit"],
  directory_read: ["path", "recursive", "pattern", "max_results"],
  directory_search: [
    "path", "query", "file_patterns", "recursive", "top_k", "threshold", "chunk_size", "max_file_size_kb",
  ],
  index_codebase: [
    "root_path", "languages", "exclude", "enrich_with_llm", "embedding_model", "root_alias", "respect_gitignore",
    "max_parallelism", "use_cache",
  ],
  index_status: [],
  codebase_map: ["level", "include_metrics", "root_fqn", "max_entries"],
  codebase_search: [
    "query", "levels", "top_k", "filter_kinds", "filter_packages", "filter_languages", "min_score",
    "include_signature", "mode",
  ],
  symbol_source: ["fqn", "mode", "max_lines", "statement_id"],
  flow_trace: ["from", "to", "direction", "max_depth", "edge_kinds", "include_all_paths", "max_paths"],
  dependency_graph: [
    "scope", "edge_kinds", "include_external", "root_fqn", "max_nodes", "include_mermaid", "include_dot",
    "node_kinds", "max_cycles", "max_cycle_members",
  ],
  impact_analysis: ["target", "direction", "max_depth", "max_nodes"],
  package_summary: ["fqn", "include_public_exports", "include_dependencies", "include_external", "include_declared", "max_exports"],
  sub_graph: ["seeds", "edge_kinds", "depth", "direction", "max_nodes", "include_mermaid", "node_kinds"],
  symbol_detail: ["fqn", "expand", "include_signature", "include_doc", "include_body_metrics", "max_children"],
  edge_list: ["cursor", "edge_kinds", "page_size", "root_fqn"],
  rag_search: ["question", "top_k", "collection"],
  rag_ingest: ["collection", "sources", "chunking_strategy", "reindex", "prune"],
  http_api: ["url", "method", "headers", "body", "content_type"],
  web_scrape: ["url", "selector", "cached", "chunk_size"],
  scrape_element: ["url", "css_selector", "extract_attributes", "include_html", "max_elements"],
  browser: ["action", "url", "node_id", "kind", "name", "query", "text", "key", "script", "save_to_path", "max_nodes", "offset", "tab", "profile"],
  file_write: ["path", "content", "encoding", "append", "create_backup"],
  shell_command: ["command", "working_directory", "timeout_seconds", "action", "job_id", "tail_lines"],
  // The tools of Orkeon #180, each with the depth-1 keys of its input (orkeon.d.ts, OrkeonBuiltInTools).
  // Nested arguments, which no rule reaches (the gate reads a top-level argument's text, and an array or
  // an object reads as its type name):
  //  - edit_batch.operations[]: expected_hash?, index?, kind, level?, module?, name?, path, position?,
  //    selector, text; `kind` names the operation (node_replace, node_insert, ensure_*, the Markdown
  //    intents) where node_ensure takes `op`; `expected_hash` (node_read's sha256) is required on a
  //    node_replace operation as on node_replace itself; `validate` is "parse" (default) or "build".
  //  - structural_rewrite is a dry run unless `dry_run` is false; `rule` is an object, `paths` an array.
  //  - github, per action: list_issues {owner, repo}, create_issue {owner, repo, title, body?},
  //    create_pr {owner, repo, base, head, title, body?}, get_pr {owner, repo, number}, search_repos
  //    {query}, get_repo {owner, repo}; the tool reads the action case-insensitively, a rule does not.
  //  - batch_anchors.a and .b are {fqns, files}, for action "overlap"; "closure" takes fqns or files.
  //  - arrays or objects: rag_ingest.sources, access_cost.*, affected_tests.changed_files,
  //    sub_graph.seeds|edge_kinds|node_kinds, edge_list.edge_kinds, structural_search.paths|rule,
  //    count_pattern.patterns, statement_query.kinds|parent_fqns, incremental_reindex.changed_files.
  glob: ["max_results", "path", "pattern"],
  grep: ["case_insensitive", "glob", "max_files", "max_results", "output_mode", "path", "pattern"],
  list_mounts: [],
  node_outline: ["path"],
  node_read: ["path", "selector"],
  access_cost: ["changed_files", "fqns", "receivers", "roots"],
  affected_tests: ["base", "changed_files"],
  batch_anchors: ["a", "action", "b", "files", "fqns"],
  documented_in: ["fqn"],
  documents_of: ["path"],
  structural_search: ["glob", "language", "max_files", "max_results", "paths", "pattern", "rule", "rule_file"],
  incremental_reindex: ["changed_files", "from_commit", "root_path", "to_commit"],
  count_pattern: ["distinct_matches", "include_matches", "max_matches_returned", "multiline", "path", "patterns"],
  statement_query: ["kinds", "parent_fqns", "semantic_query", "top_k"],
  complexity_report: ["metric", "root_fqn", "top_n"],
  edit_file: ["create_backup", "new_string", "old_string", "path", "replace_all"],
  node_replace: ["expected_hash", "path", "selector", "text"],
  node_insert: ["path", "position", "selector", "text"],
  node_ensure: ["index", "level", "module", "name", "op", "path", "selector", "text"],
  edit_batch: ["operations", "validate"],
  structural_rewrite: ["dry_run", "fix", "glob", "language", "max_files", "paths", "pattern", "rule", "rule_file"],
  github: ["action", "base", "body", "head", "number", "owner", "query", "repo", "title"],
  rag_eval: ["collection", "compare", "dataset", "k", "profile", "reindex", "use_llm_judge"],
  // The chat family (orkeon.d.ts, ChatListInput and the others): `mentions` is an array, which no rule reaches.
  chat_accounts: [],
  chat_list: ["account", "kind", "team", "limit", "cursor"],
  chat_read: ["account", "place", "message_id", "since", "until", "text_chars", "limit", "cursor"],
  chat_search: ["account", "text", "author", "mentions_me", "text_chars", "limit", "cursor"],
  chat_members: ["account", "place", "person", "limit", "cursor"],
  chat_meetings: ["account", "place", "join_link", "transcript_id", "cursor"],
  chat_send: ["account", "place", "text", "format", "mentions", "reply_to"],
  chat_edit: ["account", "place", "message_id", "thread", "text", "format", "mentions"],
  chat_delete: ["account", "place", "message_id", "thread"],
  chat_react: ["account", "place", "message_id", "reaction", "remove"],
  // Offered by the script host to every act, not a built-in of orkeon.d.ts (SpawnAgentScriptRequest).
  spawn_agent: ["agent", "input"],
  // Orkeon Code's own tools (SCRIPT_TOOLS), the keys of their schemas.
  run_validation: ["command"],
  run_tests: ["command"],
  run_build: ["project"],
  memory_recall: ["query", "types", "top_k"],
  explore_parallel: ["briefs"],
  verify_claims: ["claims"],
  memory_push: [
    "type", "title", "topic", "applies_when", "rationale", "correction", "detection_signal", "evidence", "tags",
  ],
};

/** Whether two tool names designate the same tool: Orkeon compares them case-insensitively. */
export function sameToolName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** The built-in tool `name` designates, in its own spelling; undefined when it is none. */
export function builtInTool(name: string): string | undefined {
  return RULEABLE_TOOLS.find((tool) => sameToolName(tool, name));
}

/** The tool a rule's name designates, a built-in one or one of `extraNames` (the
 *  configured extra tools), in its own spelling; undefined when it is neither. */
export function ruleableTool(name: string, extraNames: readonly string[] = []): string | undefined {
  return builtInTool(name) ?? extraNames.find((tool) => sameToolName(tool, name));
}

export interface CatalogueDecision {
  /** The effective catalogue after the rules. */
  tools: string[];
  /** Tools the mode offers and a whole-tool deny rule removed. */
  deniedByRule: string[];
  /** Allow rules that cannot take effect in this mode, with the reason — never silently dropped. */
  inert: Array<{ rule: PermissionRule; reason: string }>;
}

/** True when the rule covers every call of its tool, not only the calls an argument pattern matches. */
export function coversEveryCall(rule: PermissionRule): boolean {
  return rule.argument === undefined;
}

/** Whether a deny rule covers every call of `tool` (an agent offered it would be refused at each call). */
export function deniesEveryCall(rules: readonly PermissionRule[], tool: string): boolean {
  return rules.some((r) => r.effect === "deny" && coversEveryCall(r) && sameToolName(r.tool, tool));
}

/** Whether the host offers `tool` to every act (ACT_TOOLS), whatever the catalogue. */
function isActTool(tool: string): boolean {
  return ACT_TOOLS.some((name) => sameToolName(name, tool));
}

/** Why an allow rule does nothing in `mode`, or undefined when it can spare a question there. */
function inertReason(mode: string, rule: PermissionRule, offered: readonly string[]): string | undefined {
  // The gate reads no allow rule in plan (ModePermissionGate): plan's promise of a
  // turn that changes nothing outranks the session's rules.
  if (mode === "plan") {
    return PLAN_IGNORES_ALLOW_RULES;
  }
  // An ACT_TOOLS tool reaches the gate from every act whatever the catalogue: the gate reads an allow
  // rule on it in every other mode, dontAsk included.
  if (!offered.includes(rule.tool) && !isActTool(rule.tool)) {
    return modeDoesNotOffer(mode, rule.tool);
  }
  return undefined;
}

/**
 * The catalogue of a mode under the session's rules: the tools the mode offers,
 * the extra tools of the classes it grants included, less those a deny rule
 * covers whole. The rules themselves are the gate's to
 * enforce; this only spares the model a tool it could never call.
 *
 * An allow rule is reported as inert in `plan`, where the gate ignores every allow,
 * and wherever the mode does not offer its tool: no call of the tool can reach the gate.
 */
export function catalogueFor(
  mode: string,
  rules: readonly PermissionRule[],
  extras: readonly ExtraTool[] = [],
  families?: ToolFamilies,
): CatalogueDecision {
  const offered = toolsetFor(mode, extras, families);
  const denied = new Set(rules.filter((r) => r.effect === "deny" && coversEveryCall(r)).map((r) => r.tool));
  const inert = rules
    .filter((r) => r.effect === "allow")
    .flatMap((rule) => {
      const reason = inertReason(mode, rule, offered);
      return reason === undefined ? [] : [{ rule, reason }];
    });
  return {
    tools: offered.filter((t) => !denied.has(t)),
    deniedByRule: offered.filter((t) => denied.has(t)),
    inert,
  };
}

/** An argument name as tools declare them (`command`, `path`). */
const ARGUMENT_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** What a rule must look like, for messages. */
export const RULE_SYNTAX = "<deny|allow> <tool> [<argument>=<pattern>]";

/** The pattern without one pair of matching quotes around it: `"npm test*"` → `npm test*`. */
function unquote(pattern: string): string {
  const quote = pattern.charAt(0);
  return pattern.length >= 2 && (quote === '"' || quote === "'") && pattern.endsWith(quote)
    ? pattern.slice(1, -1)
    : pattern;
}

/** Whether the pattern starts and ends with the same quote, which reading it would take off. */
function looksQuoted(pattern: string): boolean {
  return unquote(pattern) !== pattern;
}

/**
 * Reads a rule's text by the grammar alone, `<deny|allow> <tool> [<argument>=<pattern>]`
 * (the /permissions grammar, the stored form, the line the host gate lists, e.g.
 * `allow shell_command command=npm test*`), or the `effect:tool` form stored before
 * rules took patterns. The pattern is the rest of the text after `=`, spaces
 * included, less one pair of matching quotes around it (`command="npm test*"`).
 * The tool is not checked: a stored rule may name a tool the session no longer
 * knows, and is still that rule. Null when the text is not the grammar.
 */
export function readRule(text: unknown): PermissionRule | null {
  const trimmed = String(text ?? "").trim();
  const legacy = /^([^:\s]+):([^:\s]+)$/.exec(trimmed);
  const m = /^(\S+)\s+(\S+)(?:\s+(.+))?$/.exec(legacy ? `${legacy[1]} ${legacy[2]}` : trimmed);
  if (!m) return null;
  const effect = m[1].toLowerCase();
  const tool = m[2];
  if (effect !== "deny" && effect !== "allow") return null;
  if (m[3] === undefined) return { effect, tool };
  const eq = m[3].indexOf("=");
  const argument = m[3].slice(0, Math.max(eq, 0));
  const pattern = unquote(m[3].slice(eq + 1));
  if (eq < 0 || !ARGUMENT_NAME.test(argument) || pattern.length === 0) return null;
  return { effect, tool, argument, pattern };
}

/**
 * A stored rule, as the session holds it: the rule its text reads as, its tool in
 * the spelling of the built-in or configured extra tool it designates. Null when
 * the text is not a rule or its tool is neither: such a rule is kept as written
 * (shared/application/permission-rules.ts), never enforced.
 */
export function parseStoredRule(raw: unknown, extraNames: readonly string[] = []): PermissionRule | null {
  const rule = readRule(raw);
  const tool = rule === null ? undefined : ruleableTool(rule.tool, extraNames);
  return rule === null || tool === undefined ? null : { ...rule, tool };
}

/** A rule /permissions may add, with what to say about it, or why it may not. */
export type RuleCheck =
  | { ok: true; rule: PermissionRule; warning?: string }
  | { ok: false; reason: string };

/**
 * Checks a rule to add: the grammar (readRule); a tool built in or among
 * `extraNames`, taken in its own spelling; and, for a built-in tool, an argument it
 * takes (TOOL_ARGUMENTS). The arguments of an extra tool are not known here: one is
 * accepted with a warning.
 */
export function checkRule(text: unknown, extraNames: readonly string[] = []): RuleCheck {
  const read = readRule(text);
  if (read === null) return { ok: false, reason: `expected ${RULE_SYNTAX}` };
  const tool = ruleableTool(read.tool, extraNames);
  if (tool === undefined) {
    const tools = [...RULEABLE_TOOLS, ...extraNames].join(", ");
    return { ok: false, reason: noToolARuleMayName(read.tool, tools) };
  }
  const rule = { ...read, tool };
  // The gate reads an allow rule on an ACT_TOOLS tool in every mode but plan: say so, refuse nothing.
  const accepted: RuleCheck = rule.effect === "allow" && isActTool(tool)
    ? {
      ok: true,
      rule,
      warning: offeredToEveryAct(tool),
    }
    : { ok: true, rule };
  if (rule.argument === undefined) return accepted;
  const known = TOOL_ARGUMENTS[tool];
  if (known === undefined) {
    return {
      ok: true,
      rule,
      warning: argumentsNotKnown(tool, rule.argument),
    };
  }
  if (known.includes(rule.argument)) return accepted;
  return {
    ok: false,
    reason: known.length === 0
      ? takesNoArgument(tool)
      : hasNoArgument(tool, rule.argument, known),
  };
}

/** The rule as one line, as stored and shown: the host gate's spelling
 *  (gateLine), with a pattern that starts and ends with the same quote quoted
 *  once more, so that the line reads back as this rule. */
export function formatRule(rule: PermissionRule): string {
  if (coversEveryCall(rule) || !looksQuoted(rule.pattern ?? "")) return gateLine(rule);
  return `${rule.effect} ${rule.tool} ${rule.argument}="${rule.pattern}"`;
}

/** The rule as the host gate lists it: `deny file_write`, `allow shell_command command=npm test*`. */
export function gateLine(rule: PermissionRule): string {
  const head = `${rule.effect} ${rule.tool}`;
  return coversEveryCall(rule) ? head : `${head} ${rule.argument}=${rule.pattern}`;
}

/** A key folded as far as the runtime could read two keys as one: its case, `_` and `-` dropped. Looser than the
 *  runtime's own folding (the gate snake-cases a rule's argument and a call's key alike, IToolPermissionRules.FoldKey),
 *  so a key it reads as an argument always folds to that argument's fold. */
export function foldedInputKey(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, "");
}

/** A key as the gate reads it (IToolPermissionRules.FoldKey: .NET's snake_case_lower, compared without regard to
 *  case): a `_` put between a lowercase letter or a digit and the capital after it, and before the last capital of a
 *  run followed by a lowercase letter (`filePath`, `FilePath`, `FILE_PATH` → `file_path`, `HTTPServer` →
 *  `http_server`); every other character kept, so `filepath` and `file-path` stay apart from `file_path`. Read for
 *  ASCII names, as tools name their arguments. */
export function gateFoldedKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Whether two argument names read as one argument, as the gate folds them (`Agent` and `agent`, `filePath` and
 *  `file_path`); two absent arguments are one too. */
export function sameArgument(a: string | undefined, b: string | undefined): boolean {
  return a === undefined || b === undefined ? a === b : foldedInputKey(a) === foldedInputKey(b);
}

/** The name `tool` declares for a rule's `argument` (TOOL_ARGUMENTS), the one folding alike; undefined for a tool whose
 *  arguments are not known here, or an argument it does not take. */
export function declaredArgument(tool: string, argument: string): string | undefined {
  const known = Object.entries(TOOL_ARGUMENTS).find(([name]) => sameToolName(name, tool))?.[1] ?? [];
  return known.find((name) => sameArgument(name, argument));
}

/** Whether two rules cover the same calls (same tool, same argument as the gate folds it, same pattern), whatever
 *  their effect. */
export function sameCalls(a: PermissionRule, b: PermissionRule): boolean {
  return sameToolName(a.tool, b.tool) && sameArgument(a.argument, b.argument) && a.pattern === b.pattern;
}

/**
 * Whether `text` matches `pattern` whole, as the host gate reads a rule's pattern: `*` stands for any run of
 * characters (none, or many, line breaks included); every other character stands for itself, case counting.
 * No other wildcard exists: `?`, `[`, `.`, `(` are literal.
 */
export function globMatches(pattern: string, text: string): boolean {
  const parts = pattern.split("*");
  if (parts.length === 1) return pattern === text;
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (text.length < first.length + last.length) return false;
  if (!text.startsWith(first) || !text.endsWith(last)) return false;
  // The middle parts, in order and without overlap, between the first part and the last.
  const end = text.length - last.length;
  let at = first.length;
  for (const part of parts.slice(1, -1)) {
    const found = text.indexOf(part, at);
    if (found < 0 || found + part.length > end) return false;
    at = found + part.length;
  }
  return true;
}

/**
 * Whether `rule` covers this call, by the gate's own reading (docs/permissions.md, "Rules"): the tool by
 * sameToolName; a rule without argument covers every call; otherwise the one key of `args` (own property)
 * that folds like `rule.argument` (sameArgument, as the gate folds both since Orkeon #506) must be present and its
 * text match `rule.pattern` whole. Two keys that fold alike meet a deny rule and never an allow, as the gate reads
 * them. A string argument is its text; a number or a boolean its String(); anything else (absent, null, object,
 * array) matches nothing. The effect is read for two keys alone: this says "covered", not "refused".
 * It mirrors the gate and is NOT the gate: the gate enforces the session's rules on the model's calls;
 * this function serves the tests and the tools Orkeon Code wraps around built-ins (W1), whose own
 * calls the gate does not see.
 */
export function matchesRule(rule: PermissionRule, tool: string, args: Readonly<Record<string, unknown>>): boolean {
  if (!sameToolName(rule.tool, tool)) return false;
  if (coversEveryCall(rule)) return true;
  const keys = Object.keys(args).filter((key) => sameArgument(key, rule.argument));
  if (keys.length > 1) return rule.effect === "deny";
  if (keys.length === 0) return false;
  const value = args[keys[0]];
  const text = typeof value === "string"
    ? value
    : typeof value === "number" || typeof value === "boolean" ? String(value) : undefined;
  return text !== undefined && globMatches(rule.pattern ?? "", text);
}

/** The words of a shell command as the host's shell tool splits them (ShellCommandTool.TokenizeCommand): on
 *  whitespace outside quotes, the quotes themselves dropped, nothing expanded. */
export function shellWords(command: string): string[] {
  const words: string[] = [];
  let current = "";
  let single = false;
  let double = false;
  for (const c of command) {
    if (c === "'" && !double) { single = !single; continue; }
    if (c === "\"" && !single) { double = !double; continue; }
    if (/\s/.test(c) && !single && !double) {
      if (current !== "") words.push(current);
      current = "";
      continue;
    }
    current += c;
  }
  if (current !== "") words.push(current);
  return words;
}

/**
 * A cluster of short options read as separate flags: `-Ic` as `-I -c`, `-we` as `-w -e`; code attached to the
 * cluster after its first `c`, `e` or `E` stands apart (`-Icprint(1)` read `-I -c print(1)`). A long option, or a
 * word that is not a cluster, is kept whole.
 */
function splitCluster(word: string): string[] {
  const match = /^-([A-Za-z]+)(.*)$/s.exec(word);
  if (match === null) return [word];
  const [, letters, rest] = match;
  const at = letters.search(/[ceE]/);
  if (at < 0) return rest === "" && letters.length > 1 ? [...letters].map((letter) => `-${letter}`) : [word];
  const flags = [...letters.slice(0, at + 1)].map((letter) => `-${letter}`);
  const tail = letters.slice(at + 1) + rest;
  return tail === "" ? flags : [...flags, tail];
}

/**
 * The texts a shell command is matched in by a deny rule: as written, then as the program receives it, which a
 * pattern on the raw text misses. The words rejoined by one space (`git "push"`, `git<TAB>push`, `bash  -c`); the
 * same with each backslash escape resolved, as `/bin/sh` reads it under a sandbox (`git pu\sh`); and with each
 * cluster of short options split (`python3 -Ic x` read `python3 -I -c x`, `perl -we"p 1"` read `perl -w -e p 1`), so the
 * patterns on a flag before `-c` or `-e` hold. Each form once, the raw one first.
 */
export function shellCommandForms(command: string): string[] {
  const words = shellWords(command);
  const unescaped = words.map((w) => w.replace(/\\(.)/g, "$1"));
  const split = unescaped.flatMap(splitCluster);
  return [...new Set([command, words.join(" "), unescaped.join(" "), split.join(" ")])];
}

/** What `rules` decide for this call: "deny" when a deny rule covers it (deny wins in every mode),
 *  else "allow" when an allow rule does, else undefined (the mode decides). */
export function ruleDecision(
  rules: readonly PermissionRule[], tool: string, args: Readonly<Record<string, unknown>>,
): RuleEffect | undefined {
  const covering = rules.filter((rule) => matchesRule(rule, tool, args));
  if (covering.some((rule) => rule.effect === "deny")) return "deny";
  return covering.length > 0 ? "allow" : undefined;
}
