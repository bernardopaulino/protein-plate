/**
 * The digest Next attaches to errors thrown on the server (it matches the server logs). Values thrown
 * in Client Components may not be errors at all, so everything is checked.
 */
export function errorDigest(error: unknown): string | null {
  return error instanceof Error && "digest" in error && typeof error.digest === "string"
    ? error.digest
    : null;
}
