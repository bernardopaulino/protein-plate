/**
 * Cross-site requests are rejected (defense in depth: the session cookie is already SameSite=Lax).
 * Compares the Origin header with the request's own origin. Without an Origin (native apps,
 * tools), it passes: a session is still required.
 */
export function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}
