// The agents a crew declares read-only to the runtime (Orkeon #500). The main loop's header names the explorer in
// every mode, plan and dontAsk included, because a spawn of a read-only agent is a read: a crew entry that drops
// `.readOnly()` would leave the header naming an agent the runtime refuses to spawn there. Entry points have no unit
// test, so the builder chain is read from the code, where a call left in a comment does not count.
// Run: node --test tests/repository/read-only-agents.test.ts
import { describe, it } from "node:test";
import { ok } from "node:assert";
import { readFileSync } from "node:fs";
import { chainedMethods } from "./syntax.ts";

describe("read-only agents", () => {
  it("declares the main loop's read-only children read-only, so a turn in plan can spawn them", () => {
    // Arrange
    const src = readFileSync(new URL("../../src/crews/main-loop/crew.ork.ts", import.meta.url), "utf-8");

    // Act
    const methods = chainedMethods("crew.ork.ts", src, "readOnlyChild");

    // Assert
    ok(methods.includes("readOnly"), `the read-only children's builder calls no .readOnly(): ${methods.join(", ")}`);
  });

  for (const kind of ["explorer", "verifier"]) {
    it(`builds the main loop's ${kind} with the read-only children's builder`, () => {
      // Arrange
      const src = readFileSync(new URL("../../src/crews/main-loop/crew.ork.ts", import.meta.url), "utf-8");

      // Act
      const built = new RegExp(`const ${kind} = \\([^)]*\\) => readOnlyChild\\(`).test(src);

      // Assert
      ok(built, `the ${kind} is not built by readOnlyChild`);
    });
  }

  it("never declares the main loop's writer read-only, which would hold its acts to plan and its target unwritten", () => {
    // Arrange
    const src = readFileSync(new URL("../../src/crews/main-loop/crew.ork.ts", import.meta.url), "utf-8");

    // Act
    const methods = chainedMethods("crew.ork.ts", src, "writer");

    // Assert
    ok(methods.length > 0 && !methods.includes("readOnly"), `the writer's builder: ${methods.join(", ")}`);
  });
});
