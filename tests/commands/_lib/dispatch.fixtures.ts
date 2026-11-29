// The deps launchCrew and launchMainLoop run over (FakeCrewHost, FakePermissionRules, a config store on FakeSessionStore
// and FakeFiles, FakeToolCatalogue, a recording log), the gate noted at launch, and the expected
// gate lines and warnings that run past a line.
import { runMode } from "../../../src/commands/_lib/settings/mode.ts";
import { createConfigStore, USER_CONFIG_FILE_PATH } from "../../../src/shared/application/config-store.ts";
import { createSessionIo } from "../../../src/shared/application/session-io.ts";
import { resolveFallbackMode } from "../../../src/shared/domain/permission-modes.ts";
import { PERMISSION_RULES_STATE_KEY } from "../../../src/shared/domain/session-keys.ts";
import { DEFAULT_MEMORY_DIR, memoryWriteRules } from "../../../src/shared/domain/shared-memory/layout.ts";
import { gateLine as memoryGateLine } from "../../../src/shared/domain/agent-policy/permission.ts";
import { pathListRules, userConfigRules } from "../../../src/shared/domain/agent-policy/path-rules.ts";
import { SECRETS_HOST } from "../../support/fixtures/host-context.ts";
import { FakeCrewHost } from "../../support/doubles/fake-crew-host.ts";
import { FakeDecisionModel } from "../../support/doubles/fake-decision-model.ts";
import { FakeFiles } from "../../support/doubles/fake-files.ts";
import { FakeLogger } from "../../support/doubles/fake-logger.ts";
import type { ProfilePick } from "../../../src/shared/application/ports.ts";
import { FakeProfilePicker } from "../../support/doubles/fake-profile-picker.ts";
import { FakePermissionRules } from "../../support/doubles/fake-permission-rules.ts";
import { FakeSessionStore } from "../../support/doubles/fake-session-store.ts";
import { FakeToolCatalogue } from "../../support/doubles/fake-tool-catalogue.ts";
import { WORKSPACE } from "../../../src/shared/domain/vfs.ts";

/** The built-in denies every sync adds after the session's rules: no model tool writes the memory's candidates or entries. */
const MEMORY_LINES = memoryWriteRules(DEFAULT_MEMORY_DIR).map(memoryGateLine);
/** Then the whole /user-config mount closed: every built-in deny, in the gate's order. */
export const BUILT_IN_GATE = [...MEMORY_LINES, ...userConfigRules().map(memoryGateLine)].map((line) => `add ${line}`);
/** The deny rules of SECRETS_HOST's paths.deny, as the gate receives them. */
export const SECRETS_GATE = pathListRules(SECRETS_HOST.lists).map((rule) => `add ${memoryGateLine(rule)}`);

/** The memory paths no model tool writes, absolute and relative. */
export const MEMORY_PATHS: readonly string[] = [
  `${WORKSPACE}/.orkeon/memory/entries/mistake/x.md`, ".orkeon/memory/entries/method/x.md",
  `${WORKSPACE}/.orkeon/memory/candidates/x.md`, ".orkeon/memory/candidates/x.md",
];

export const FALLBACK_VIA = resolveFallbackMode(undefined).explanation;

/** A log recording what launchCrew logs: each info with its data, each warning. */
export function recordingLog() {
  const logged: Array<{ message: string; data: unknown }> = [];
  const warned: string[] = [];
  const log = {
    info: (message: string, data?: object) => logged.push({ message, data }),
    warn: (message: string) => warned.push(message),
  };
  return { log, logged, warned };
}

/** launchCrew's deps over a FakeCrewHost; with `launchError`, every launch throws an error of that message. */
export function crewDeps(launchError?: string) {
  const crews = new FakeCrewHost();
  if (launchError !== undefined) crews.launchFailure = new Error(launchError);
  const { log, logged, warned } = recordingLog();
  return { crews, deps: { crews, log }, log, logged, warned };
}

/** crewDeps with a config store whose user settings name `llm.profile`, or hold the `value` given. */
export function profiledCrewDeps(value?: string) {
  const base = crewDeps();
  const files = new FakeFiles();
  if (value !== undefined) files.files.set(USER_CONFIG_FILE_PATH, JSON.stringify({ "llm.profile": value }));
  const config = createConfigStore({ files, session: new FakeSessionStore() });
  return { ...base, config };
}

/** crewDeps over the user settings `settings`, with what routing reads: a decision model on the host and a pick that
 *  answers `small`. */
export function routedCrewDeps(settings: Record<string, string>) {
  const base = crewDeps();
  const files = new FakeFiles();
  files.files.set(USER_CONFIG_FILE_PATH, JSON.stringify(settings));
  const session = new FakeSessionStore();
  const decision = new FakeDecisionModel();
  const picker = new FakeProfilePicker();
  return { ...base, config: createConfigStore({ files, session }), routing: { decision, picker, files, session } };
}

export const NOT_A_PROFILE_WARNING = "llm.profile: 'a b' holds a space: a profile is one name, as the host's settings spell it; the host's default model this launch";

export const NOT_AN_AGENTS_PROFILE_WARNING = "agents.profile: 'a b' holds a space: a profile is one name, as the host's settings spell it; the agents follow llm.profile this launch";

export const CHAIN_LIMIT_ERROR = "chain depth 8 reached (MaxChainDepth 8, /dev-batches)";

/** The host's refusal of an exclusive launch while the crew runs (Orkeon #239). */
export const EXCLUSIVE_ERROR = "crew 'code-review' already running (ticket t2)";

/** launchMainLoop's deps, the session holding the rules `stored`; `atLaunch.gate` is what the gate held when the crew
 *  was launched. */
export function mainLoopDeps(...stored: string[]) {
  const { log, logged, warned } = recordingLog();
  const gate = new FakePermissionRules();
  const crews = new FakeCrewHost();
  const atLaunch: { gate: string[] | null } = { gate: null };
  crews.onLaunch = () => { atLaunch.gate = [...gate.calls]; };
  const store = new FakeSessionStore();
  store.state.set(PERMISSION_RULES_STATE_KEY, JSON.stringify(stored));
  const config = createConfigStore({ files: new FakeFiles(), session: store });
  const catalogue = new FakeToolCatalogue();
  const deps = { session: createSessionIo({ store, config }), config, catalogue, crews, gate, log };
  return { gate, crews, atLaunch, logged, warned, store, config, catalogue, deps };
}

/** A config store over `store` whose settings file cannot be read. */
export function unreadableFileConfig(store: FakeSessionStore) {
  const files = new FakeFiles();
  files.readErrors.set(`${WORKSPACE}/.orkeon/config.json`, new Error("permission denied"));
  return createConfigStore({ files, session: store });
}

export const START_SCRIPT = { script: "/tmp/orkeon-code/session-start.sh", lines: ["a", "b"] };

export const UNREADABLE_EXTRA_TOOLS_WARNINGS = [
  `tools.extra could not be read (${WORKSPACE}/.orkeon/config.json could not be read or parsed): no extra tool this turn`,
  "permission rule 'deny create_issue' is dormant: tools.extra does not list its tool, the gate does not get it",
  `llm.profile could not be read (${WORKSPACE}/.orkeon/config.json could not be read or parsed): the host's default model this launch`,
  `agents.profile could not be read (${WORKSPACE}/.orkeon/config.json could not be read or parsed): the agents follow llm.profile this launch`,
  `agents.explorer.profile could not be read (${WORKSPACE}/.orkeon/config.json could not be read or parsed): these agents follow agents.profile, else llm.profile, this launch`,
  `agents.writer.profile could not be read (${WORKSPACE}/.orkeon/config.json could not be read or parsed): these agents follow agents.profile, else llm.profile, this launch`,
  `agents.verifier.profile could not be read (${WORKSPACE}/.orkeon/config.json could not be read or parsed): these agents follow agents.profile, else llm.profile, this launch`,
];

/** A tools.extra with a tool registered, one not, a bad access, a second entry of a name and a built-in tool. */
export const MIXED_EXTRA_TOOLS = "transcribe_audio:read, search_issues gone_tool:read bad:exec search_issues:read file_write";

const EXTRA_ENTRY_RULE = "each entry is <name>[:read|:write], a tool that is not built in, named once";

export const MIXED_EXTRA_TOOLS_WARNINGS = [
  "extra tool 'gone_tool' is not registered by the host and is left out " +
    "(its MCP server did not connect, its plugin did not load, or the name is mistyped)",
  `tools.extra: 'bad:exec' is ignored (${EXTRA_ENTRY_RULE})`,
  `tools.extra: 'search_issues:read' is ignored (${EXTRA_ENTRY_RULE})`,
  `tools.extra: 'file_write' is ignored (${EXTRA_ENTRY_RULE})`,
  "permission rule 'deny never_configured' is dormant: tools.extra does not list its tool, the gate does not get it",
];

/** MCP names spelt in other cases and styles, one of them never registered. */
export const MCP_EXTRA_TOOLS = "Get-File-Contents:read listissues SEARCH_CODE get_file_contents";
export const MCP_REGISTERED: readonly string[] = ["get-file-contents", "listIssues", "search_code"];

export const MCP_UNREGISTERED_WARNING =
  "extra tool 'get_file_contents' is not registered by the host and is left out " +
  "(its MCP server did not connect, its plugin did not load, or the name is mistyped)";

/** A session whose voice.reply holds `value` (unset when undefined), the host registering `registered`. */
export async function voiceDeps(value: string | undefined, ...registered: string[]) {
  const crews = new FakeCrewHost();
  const store = new FakeSessionStore();
  const config = createConfigStore({ files: new FakeFiles(), session: store });
  if (value !== undefined) await config.writeSession({ "voice.reply": value });
  const catalogue = new FakeToolCatalogue();
  for (const name of registered) catalogue.tools.set(name, "");
  const warned: string[] = [];
  const log = { info: () => {}, warn: (message: string) => warned.push(message) };
  return {
    crews, warned, config,
    deps: { session: createSessionIo({ store, config }), config, catalogue, crews, gate: new FakePermissionRules(), log },
  };
}

export type VoiceDeps = Awaited<ReturnType<typeof voiceDeps>>;

/** The deps of `s`, their config failing every read of a value. */
export function unreadableVoiceDeps(s: VoiceDeps): VoiceDeps["deps"] {
  const config = { ...s.config, readValue: async () => { throw new Error("config.json unreadable"); } };
  return { ...s.deps, config } as VoiceDeps["deps"];
}

export const QUIET_VOICE_CASES: readonly { name: string; value: string | undefined; registered: string[] }[] = [
  { name: "adds nothing when it is off", value: "off", registered: ["speak"] },
  { name: "adds nothing when it is unset", value: undefined, registered: ["speak"] },
];

export const NO_SPEAK_WARNING =
  "voice.reply is on but the host registers no 'speak': the answer is not read aloud " +
  "(start orkeon-code with ORKEON_CODE_AUDIO_DIR and ORKEON_CODE_VOICE=1)";

export const UNREADABLE_VOICE_WARNINGS = [
  "tools.extra could not be read (config.json unreadable): no extra tool this turn",
  "voice.reply could not be read (config.json unreadable): the answer is not read aloud this turn",
  "llm.profile could not be read (config.json unreadable): the host's default model this launch",
  "agents.profile could not be read (config.json unreadable): the agents follow llm.profile this launch",
  "agents.explorer.profile could not be read (config.json unreadable): these agents follow agents.profile, else llm.profile, this launch",
  "agents.writer.profile could not be read (config.json unreadable): these agents follow agents.profile, else llm.profile, this launch",
  "agents.verifier.profile could not be read (config.json unreadable): these agents follow agents.profile, else llm.profile, this launch",
];

/** A session where /mode plan was run, with the stores it holds. */
export async function planModeSession() {
  const crews = new FakeCrewHost();
  const store = new FakeSessionStore();
  const files = new FakeFiles();
  const config = createConfigStore({ files, session: store });
  const session = createSessionIo({ store, config });
  await runMode(["plan"], { session, log: new FakeLogger() });
  return { crews, files, config, session };
}

/** A sink for the lines and the markdown blocks writeCompleted writes. */
export function lineSink() {
  const lines: string[] = [];
  const blocks: { kind: string; text: string }[] = [];
  return {
    lines,
    blocks,
    out: {
      writeLine: (line: string) => lines.push(line),
      writeBlock: (block: { kind: string; text: string }) => blocks.push(block),
    },
  };
}

/** What the host's `chat_accounts` answers at launch, and whether the main loop is then handed the chat family. */
export const CHAT_LAUNCH_CASES: readonly { name: string; reply?: unknown; chat: boolean }[] = [
  { name: "hands the main loop the chat family when chat_accounts lists an account", reply: { accounts: [{ name: "team" }] }, chat: true },
  { name: "hands the main loop no chat family when chat_accounts lists none", reply: { accounts: [] }, chat: false },
  { name: "hands the main loop no chat family when chat_accounts fails", reply: new Error("sign-in required"), chat: false },
  { name: "hands the main loop no chat family on a host without chat_accounts", chat: false },
];

/** crewDeps as withRoutedProfile hands them on when the pick moved the launch to `small` under a session on `large`,
 *  with the level `low` decided. */
export function routedLaunchDeps() {
  const base = crewDeps();
  return { ...base, deps: { ...base.deps, llmProfile: "small", llmProfileFallback: "large", effort: "low" as const } };
}

/** The pick of `Large`, the session's own rung as the host spells it on the ladder `Small,Large`. */
export const SAME_RUNG_OTHER_CASE: ProfilePick = { value: "Large", reason: "model", picked: "Large", probability: 0.9 };

/** A launch whose crew forwards /effort: the routing may pick its thinking level. */
export const THINKING_LAUNCH = { crew: "dev-plan", brief: "/dev-plan invoice-export", thinks: true };

/** The pick of `small` with the level `low` answered in the same call. */
export const PICK_WITH_LEVEL: ProfilePick = {
  value: "small", reason: "model", picked: "small", probability: 0.9,
  effort: { value: "low", reason: "model", picked: "low", probability: 0.8 },
};

/** The pick of `large`, the session's own rung, with the level `low` answered in the same call. */
export const SAME_RUNG_WITH_LEVEL: ProfilePick = {
  value: "large", reason: "model", picked: "large", probability: 0.9,
  effort: { value: "low", reason: "model", picked: "low", probability: 0.8 },
};
