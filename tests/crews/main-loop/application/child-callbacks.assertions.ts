// Checks on the verdicts of a child act's callbacks.
import { ok } from "node:assert";

import type { ToolCallVerdict } from "../../../../src/shared/application/dev/tool-callbacks.ts";

/** `verdict` is a refusal whose reason mentions every text of `mentions`. */
export function assertDenied(verdict: ToolCallVerdict, mentions: readonly string[]): void {
  ok(typeof verdict === "object" && "deny" in verdict, `not a refusal: ${JSON.stringify(verdict)}`);
  for (const text of mentions) ok(verdict.deny.includes(text), `the refusal does not say "${text}": ${JSON.stringify(verdict)}`);
}
