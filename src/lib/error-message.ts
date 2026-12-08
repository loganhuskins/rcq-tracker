/** The message of a caught value, for results and logs. Anything that is not an Error is stringified. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
