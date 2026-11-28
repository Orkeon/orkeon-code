// Checks on the command surface.
import { match, ok, strictEqual } from "node:assert";
import { basename } from "node:path";
import { groupOf, slugOf } from "./command-surface.fixtures.ts";
import type { Cmd, ExportLine } from "./command-surface.fixtures.ts";

/** Each command file declares exactly one name literal. */
export function assertOneNameEach(cmds: readonly Cmd[]): void {
  for (const c of cmds) strictEqual(c.names.length, 1, `${c.file}: expected exactly one name literal, found ${c.names.length}`);
}

/** No name or alias is declared twice (loader ValidateGlobalUniqueness). */
export function assertNoNameConflict(cmds: readonly Cmd[]): void {
  const seen = new Map<string, string>();
  for (const c of cmds) {
    for (const n of [c.name, ...c.aliases]) {
      ok(!seen.has(n), `duplicate command name '${n}' in ${c.file} and ${seen.get(n)}`);
      seen.set(n, c.file);
    }
  }
}

/** Each alias of `expected` is owned by the command it names. */
export function assertAliasesOf(owner: ReadonlyMap<string, string>, expected: readonly (readonly [string, string])[]): void {
  for (const [alias, name] of expected) strictEqual(owner.get(alias), name, `/${alias} must stay an alias of /${name}`);
}

/** None of `retired` is a name or an alias of the surface. */
export function assertNamesAbsent(names: ReadonlySet<string>, retired: readonly string[]): void {
  for (const r of retired) ok(!names.has(r), `/${r} was retired and must not come back as a name or an alias`);
}

/** Every name matches the loader's kebab-case rule. */
export function assertKebabNames(cmds: readonly Cmd[]): void {
  for (const c of cmds) match(c.name, /^[a-z][a-z0-9-]*$/, `${c.file}: '${c.name}'`);
}

/** Every file slug is the name the file declares. */
export function assertSlugsMatchNames(cmds: readonly Cmd[]): void {
  for (const c of cmds) strictEqual(slugOf(c.file), c.name, `${c.file} declares '${c.name}'`);
}

/** Every command file sits in one of the functional folders, one level under src/commands/. */
export function assertInAGroup(cmds: readonly Cmd[], groups: readonly string[]): void {
  for (const c of cmds) {
    const group = groupOf(c.file);
    ok(groups.includes(group), `${c.file}: not in a functional folder (${groups.join(", ")})`);
    strictEqual(c.file, `${group}/${basename(c.file)}`, `${c.file}: a command file sits one folder deep`);
  }
}

/** Every command of `expected` is among `names`; `wave` names the wave in the message. */
export function assertCommandsPresent(names: ReadonlySet<string>, expected: readonly string[], wave: string): void {
  for (const n of expected) ok(names.has(n), `missing ${wave} command: ${n}`);
}

/** No command file holds a top-level export. */
export function assertNoTopLevelExport(found: readonly { file: string; offenders: readonly ExportLine[] }[]): void {
  for (const { file, offenders } of found) {
    strictEqual(
      offenders.length, 0,
      `${file} has a top-level export at line ${offenders[0]?.n} (${offenders[0]?.line}) — ` +
      "Jint evaluates command files in script mode and will refuse to load it",
    );
  }
}

/** The descriptor holds one instance at a time and queues the lines typed meanwhile, with a bound of its own. */
export function assertQueuesTurns(keys: ReadonlyMap<string, string>): void {
  strictEqual(keys.get("maxConcurrent"), "1", "/assistant does not run one turn at a time (maxConcurrent: 1)");
  strictEqual(keys.get("whenBusy"), `"queue"`, "/assistant does not keep a line typed while a turn runs (whenBusy: \"queue\")");
  strictEqual(keys.get("maxQueued"), "MAX_WAITING_TURNS",
    "/assistant does not bound the lines kept waiting by the constant the docs state (maxQueued: MAX_WAITING_TURNS)");
}
