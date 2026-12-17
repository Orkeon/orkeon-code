// /copy (commands/_lib/session/copy.ts): the last answer printed and written, over the fakes. Run:
//   node --test tests/commands/_lib/session/copy.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { COPY_FILE_PATH, runCopy } from "../../../../src/commands/_lib/session/copy.ts";
import { copyDeps, IN_FILE, PRINTED, PRINTED_ONLY } from "./copy.fixtures.ts";

describe("/copy — runCopy", () => {
  it("prints the last assistant message whole and writes it to the file", async () => {
    // Arrange
    const deps = copyDeps();

    // Act
    const view = await runCopy(deps);

    // Assert
    deepStrictEqual(deps.printed, PRINTED);
    deepStrictEqual(deps.files.writes, [{ path: COPY_FILE_PATH, content: "two\nlines" }]);
    deepStrictEqual(view, { text: IN_FILE });
  });

  it("keeps the print and warns when the file cannot be written", async () => {
    // Arrange
    const deps = copyDeps();
    deps.files.writeErrors.push({ prefix: "/output", error: () => new Error("read-only\nvolume") });

    // Act
    const view = await runCopy(deps);

    // Assert
    deepStrictEqual(deps.printed, PRINTED);
    deepStrictEqual(deps.log.lines, ["warn: /copy could not write /output/copy.txt: read-only"]);
    deepStrictEqual(view, { text: PRINTED_ONLY });
  });

  it("says there is nothing to copy before the first answer", async () => {
    // Arrange
    const deps = copyDeps([{ role: "user", content: "first" }]);

    // Act
    const view = await runCopy(deps);

    // Assert
    deepStrictEqual(view, { text: "no assistant output in the buffer yet." });
    deepStrictEqual(deps.files.writes, []);
  });

  it("says there is nothing to copy when the buffer cannot be read", async () => {
    // Arrange
    const deps = copyDeps();
    deps.session.failure = new Error("no session tools");

    // Act
    const view = await runCopy(deps);

    // Assert
    deepStrictEqual(view, { text: "no assistant output in the buffer yet." });
  });
});
