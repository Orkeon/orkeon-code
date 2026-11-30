// The opened folders the checkout resolution is tested on: a checkout, a folder inside a larger one, and a parent
// whose subfolders hold two repositories beside a plain folder and a hidden one.
import { FakeFiles } from "../../../support/doubles/fake-files.ts";
import { FakeShell } from "../../../support/doubles/fake-shell.ts";
import { GIT_TOPLEVEL } from "../../../../src/shared/application/dev/resolve-work-folder.ts";
import { gitToplevelOf } from "../../../../src/shared/application/dev/resolve-checkouts.ts";

export interface OpenedFolder { shell: FakeShell; files: FakeFiles }

/** git reports `top` for the opened folder (an empty string and exit 128 for no work tree). */
export function openedFolder(top: string): OpenedFolder {
  const shell = new FakeShell();
  shell.results[GIT_TOPLEVEL] = top === "" ? { stdout: "", exitCode: 128 } : { stdout: `${top}\n` };
  return { shell, files: new FakeFiles() };
}

/** A parent with no work tree whose subfolders are `repositories` (each its own top), `plain` and `.orkeon`. */
export function parentOf(repositories: readonly string[], plain: readonly string[] = ["docs"]): OpenedFolder {
  const folder = openedFolder("");
  folder.files.folderListings.set("/workspace", [...plain, ".orkeon", ...[...repositories].reverse()]);
  for (const name of repositories) folder.shell.results[gitToplevelOf(name)] = { stdout: `/workspace/${name}\n` };
  for (const name of plain) folder.shell.results[gitToplevelOf(name)] = { stdout: "", exitCode: 128 };
  return folder;
}
