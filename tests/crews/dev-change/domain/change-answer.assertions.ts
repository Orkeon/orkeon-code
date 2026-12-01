// Checks on what checkChangeAnswer returns.
import { deepStrictEqual, ok, strictEqual } from "node:assert";
import type { Checked } from "../../../../src/shared/domain/agents/charter.ts";

/** The problems of a check: none when it passed. */
function problemsOf(result: Checked<unknown>): string[] {
  return result.ok ? [] : result.problems;
}

/** The check found no problem. */
export function assertNoProblem(result: Checked<unknown>, what: string): void {
  deepStrictEqual(problemsOf(result), [], what);
}

/** The check passed and the brief's questions read `expected`. */
export function assertQuestions(result: Checked<unknown>, expected: readonly unknown[]): void {
  deepStrictEqual(problemsOf(result), []);
  ok(result.ok);
  deepStrictEqual((result.value as { questions: unknown[] }).questions, expected);
}

/** The check found a problem matching `problem`. */
export function assertProblem(result: Checked<unknown>, problem: RegExp): void {
  const problems = problemsOf(result);
  ok(problems.some((p) => problem.test(p)), `no problem matches ${problem}: ${JSON.stringify(problems)}`);
}

/** The check passed and `nameOf` reads `expected` in the brief. */
export function assertNamed<T>(result: Checked<T>, nameOf: (value: T) => string, expected: string): void {
  deepStrictEqual(problemsOf(result), []);
  ok(result.ok);
  strictEqual(nameOf(result.value), expected);
}
