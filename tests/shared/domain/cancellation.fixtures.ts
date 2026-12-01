// What a runtime call may throw, and whether each is the run's cancellation.

/** An error named `name`, as the runtime passes a .NET exception through. */
function named(name: string, message: string): Error {
  const e = new Error(message);
  e.name = name;
  return e;
}

export const CANCELLATION_CASES: ReadonlyArray<{ name: string; error: unknown; expected: boolean }> = [
  { name: "reads an OperationCanceledException by its name as a cancellation", error: named("OperationCanceledException", "x"), expected: true },
  { name: "reads an exception whose CLR type is OperationCanceledException as a cancellation", error: { clrType: "OperationCanceledException", message: "x" }, expected: true },
  { name: "reads a wrapped OperationCanceledException by its sentence as a cancellation", error: new Error("System.OperationCanceledException: The operation was canceled."), expected: true },
  {
    name: "reads an OperationCanceledException named after 1200 characters of message as a cancellation",
    error: new Error(`${"x".repeat(1300)} System.OperationCanceledException: The operation was canceled.`), expected: true,
  },
  { name: "reads a DOM abort as a cancellation", error: named("AbortError", "aborted"), expected: true },
  { name: "reads a TaskCanceledException as a failure, an HTTP timeout raising it too", error: named("TaskCanceledException", "timed out"), expected: false },
  { name: "reads another error as a failure", error: new Error("no tty"), expected: false },
];
