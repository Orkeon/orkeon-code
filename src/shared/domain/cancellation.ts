// Whether what a runtime call threw is the run's cancellation: .NET's OperationCanceledException as the runtime
// passes it through (its name or CLR type, or its sentence once wrapped), or the DOM's abort. Not TaskCanceled: .NET
// raises it for an HTTP timeout too, which is a failure. The whole message is read, not errorText's cut one: a
// sentence wrapped after a long message still names the cancellation. Pure.

const CANCEL_NAME = /^OperationCanceled(?:Exception)?$|^AbortError$/;
const CANCEL_MESSAGE = /\bOperationCanceledException\b|\bthe operation was cancell?ed\b/i;

/** Whether `error` is the run's cancellation rather than a failure. */
export function isCancellation(error: unknown): boolean {
  const { name, clrType } = (typeof error === "object" && error !== null ? error : {}) as { name?: unknown; clrType?: unknown };
  return [name, clrType].some((n) => typeof n === "string" && CANCEL_NAME.test(n)) || CANCEL_MESSAGE.test(error instanceof Error ? error.message : String(error));
}
