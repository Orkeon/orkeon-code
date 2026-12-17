// /doctor — health check: runtime, LLM reachability, tools, mounts
// (baseline 04 §/doctor: "validate the runtime environment, configuration
// integrity, API connectivity, and tool availability; emit a per-check
// pass/fail report").
//
// B-11 deepening. The pre-B-11 version probed three binary versions
// (node/git/dotnet) and stopped, so the four checks the baseline asks for were one:
// nothing looked at the LLM configuration, the tool catalogue or the VFS mounts.
//
// Today's debugging round is the argument for this: a REPL booted with no `Llm`
// section answered every turn with silence, and /doctor — the command whose entire
// job is to say "this host is not going to work" — reported three green rows.
//
// What "LLM" can honestly check from script-land: whether the host reports a model
// at all. Reachability would need a real call, i.e. money and a wait, so the check
// says what it verified and what it did not rather than implying a ping.

import type {
  Files, RuntimeInfo, RuntimeInfoReader, SessionMetadata, Shell, Telemetry, ToolCatalogue,
} from "../../../shared/application/ports.ts";
import type { ConfigStore } from "../../../shared/application/config-store.ts";
import { CODE_INTEL_TOOLS } from "../../../shared/domain/code-intel-contract.ts";
import { knownConfigKeys } from "../../../shared/domain/config-schema.ts";
import { readHostContext } from "../../../shared/application/host-context.ts";
import { describeHostLayout } from "../../../shared/domain/host-layout.ts";
import { listedEntries } from "../../../shared/domain/agent-policy/path-rules.ts";
import { CLI_BUILD, CLI_NAME, CLI_VERSION, isPinnedCommit } from "./meta.ts";
import type { CommandView } from "../view.ts";
import { WORKSPACE } from "../../../shared/domain/vfs.ts";
import {
  ALL_CHECKS_PASSED, CHECK_CODE_INTEL, CHECK_LLM_CATALOGUE, CHECK_LLM_MODEL, CHECK_PROJECT_FILE, CHECK_SESSIONS,
  NO_AVAILABLE_MODELS, NO_MODEL, NO_PATH_LIST, checksFailed, checksPassedWarned, codeIntelAbsent, essentialsPresent,
  modelNotPinged, oldSessionsLeft, projectSettingIgnored, versionNoRuntime, versionNotPinned, versionPinned,
  workspaceNotWritable,
} from "./messages.ts";
import { firstLineOf } from "../../../shared/domain/error-text.ts";

/** Tools the coding agent cannot work without — absence is a FAIL, not a note. */
export const ESSENTIAL_TOOLS = ["file_read", "file_write", "shell_command", "directory_read", "session_store"];

/** Where the runtime kept the sessions before the launcher mounted them outside the project. */
export const OLD_SESSIONS_DIR = `${WORKSPACE}/.orkeon/sessions`;

export type DoctorRow = { check: string; result: string; detail: string };
export const PASS = "✅";
export const WARN = "⚠";
export const FAIL = "❌";

export interface DoctorDeps {
  shell: Shell;
  telemetry: Pick<Telemetry, "readMetadata">;
  catalogue: Pick<ToolCatalogue, "names">;
  /** The mounts, the old sessions folder, and launch.json (the host's layout). */
  files: Pick<Files, "mounts" | "list" | "read">;
  /** What the project file could not widen, and the two settings files' path lists. */
  config: Pick<ConfigStore, "readValue" | "readFile" | "readUserFile">;
  /** The running runtime's reader (Orkeon #225); absent, or answering nothing: the version row names the pin alone. */
  runtime?: RuntimeInfoReader;
}

/** Code's own version, the version row starts with. */
export const CODE_VERSION_DETAIL = `${CLI_NAME} ${CLI_VERSION} (${CLI_BUILD})`;

/** The version row: Code's own, then the running Orkeon, by the commit its build carries, against the commit
 *  pinned by .orkeon-version: a pass when they are the same, a warning when they differ or the runtime reports no
 *  commit; when the host names no runtime, the pin alone and where the launcher says what it found. */
export function versionRow(runtime: RuntimeInfo | undefined): DoctorRow {
  if (runtime === undefined) {
    return {
      check: "version",
      result: PASS,
      detail: versionNoRuntime(CODE_VERSION_DETAIL),
    };
  }
  const found = `Orkeon ${runtime.version}${runtime.commit ? `+${runtime.commit}` : ""} (${runtime.channel})`;
  return isPinnedCommit(runtime.commit)
    ? { check: "version", result: PASS, detail: versionPinned(CODE_VERSION_DETAIL, found) }
    : {
      check: "version",
      result: WARN,
      detail: versionNotPinned(CODE_VERSION_DETAIL, found),
    };
}

/** Every check, one row each, and the verdict over them. */
export async function runDoctor(deps: DoctorDeps): Promise<CommandView> {
  const { shell, telemetry, catalogue, files } = deps;
  const rows: DoctorRow[] = [versionRow(deps.runtime?.read())];

  // 1. Toolchain (unchanged in intent, now one row per binary with the version).
  for (const p of [
    { tool: "node", cmd: "node --version" },
    { tool: "git", cmd: "git --version" },
    { tool: "dotnet", cmd: "dotnet --version" },
  ]) {
    try {
      const r = await shell.run(p.cmd);
      const ok = r.exitCode === 0;
      rows.push({ check: `toolchain: ${p.tool}`, result: ok ? PASS : FAIL, detail: r.stdout.trim() || "(no output)" });
    } catch (e: any) {
      rows.push({ check: `toolchain: ${p.tool}`, result: FAIL, detail: firstLineOf(e) });
    }
  }

  // 2. LLM configuration — the check that was missing when it was needed.
  const md = await telemetry.readMetadata().catch((): SessionMetadata => ({}));
  const model = (md.model ?? "").trim();
  const declared = md.availableModels ?? [];
  rows.push({
    check: CHECK_LLM_MODEL,
    result: model ? PASS : FAIL,
    detail: model ? modelNotPinged(model) : NO_MODEL,
  });
  rows.push({
    check: CHECK_LLM_CATALOGUE,
    result: declared.length > 0 ? PASS : WARN,
    detail: declared.length > 0 ? declared.join(", ") : NO_AVAILABLE_MODELS,
  });

  // 3. Tool catalogue.
  const available = new Set(catalogue.names());
  const missingEssential = ESSENTIAL_TOOLS.filter((t) => !available.has(t));
  rows.push({
    check: "tools: essential",
    result: missingEssential.length === 0 ? PASS : FAIL,
    detail: missingEssential.length === 0
      ? essentialsPresent(available.size, ESSENTIAL_TOOLS.length)
      : `MISSING: ${missingEssential.join(", ")}`,
  });
  const missingIntel = CODE_INTEL_TOOLS.filter((t) => !available.has(t));
  rows.push({
    check: CHECK_CODE_INTEL,
    result: missingIntel.length === 0 ? PASS : WARN,
    detail: missingIntel.length === 0
      ? `all ${CODE_INTEL_TOOLS.length} present`
      : codeIntelAbsent(missingIntel),
  });

  // 4. VFS mounts — /workspace read-write is the precondition for everything.
  try {
    const list = await files.mounts();
    const described = list.map((m) => `${m.path}(${m.rights ?? "?"})`);
    const workspace = list.find((m) => m.path === WORKSPACE);
    const hasWorkspace = workspace !== undefined
      && (workspace.rights === "rw" || workspace.rights === "rwnd");
    rows.push({
      check: "vfs: mounts",
      result: hasWorkspace ? PASS : FAIL,
      // /workspace read-WRITE is the precondition for everything the agent does;
      // a read-only mount would fail every edit with a permissions error later.
      detail: (described.join(" ") || "(none)") +
        (hasWorkspace ? "" : workspaceNotWritable(WORKSPACE)),
    });
  } catch (e: any) {
    rows.push({ check: "vfs: mounts", result: WARN, detail: `list_mounts unavailable: ${firstLineOf(e)}` });
  }

  // 4b. The host the launcher described (launch.json) and the user's path lists, as every act's callbacks read them:
  // the layout with each mount's base, the lists, and every entry or file they could not read.
  const host = await readHostContext(files, deps.config);
  const lists = [
    ...(host.lists.deny.length > 0 ? [`deny: ${listedEntries(host.lists.deny).join(", ")}`] : []),
    ...(host.lists.allow.length > 0 ? [`allow: ${listedEntries(host.lists.allow).join(", ")}`] : []),
  ];
  rows.push({
    check: "host: paths",
    result: host.problems.length === 0 ? PASS : WARN,
    detail: [
      describeHostLayout(host.layout), ...(lists.length > 0 ? lists : [NO_PATH_LIST]), ...host.problems.map((p) => `⚠ ${p}`),
    ].join("; "),
  });

  // 5. Sessions left in the project: the runtime kept them in /workspace/.orkeon/sessions
  // before the launcher mounted /sessions outside the project (QL-04). Left alone, named here.
  const inProject = await files.list(OLD_SESSIONS_DIR, 1).catch((): string[] => []);
  rows.push({
    check: CHECK_SESSIONS,
    result: inProject.length === 0 ? PASS : WARN,
    detail: inProject.length === 0
      ? "nothing in .orkeon/sessions"
      : oldSessionsLeft(OLD_SESSIONS_DIR),
  });

  // 6. What the project file set and could not widen (QL-06): said here as /permissions says it.
  const ignored: string[] = [];
  for (const key of knownConfigKeys()) {
    const r = await deps.config.readValue(key).catch(() => undefined);
    if (r?.ignored !== undefined) ignored.push(projectSettingIgnored(key, r.ignored.value, r.ignored.reason));
  }
  rows.push({
    check: CHECK_PROJECT_FILE,
    result: ignored.length === 0 ? PASS : WARN,
    detail: ignored.length === 0 ? "widens nothing" : ignored.join("; "),
  });

  const failed = rows.filter((r) => r.result === FAIL).length;
  const warned = rows.filter((r) => r.result === WARN).length;
  return {
    table: rows,
    text: failed > 0
      ? checksFailed(failed, warned)
      : warned > 0
        ? checksPassedWarned(warned)
        : ALL_CHECKS_PASSED,
  };
}
