/** The only Better Auth endpoints the app uses; all others respond 404. */
export const AUTH_ROUTES: ReadonlySet<string> = new Set([
  // Redirect sign-in (web): Google and Apple
  "POST /sign-in/social",
  "GET /callback/google",
  "GET /callback/apple",
  // Apple returns the code via form_post
  "POST /callback/apple",
  "POST /sign-out",
  "GET /get-session",
  // The delete-account screen asks for a sign-in with the account's provider
  "GET /list-accounts",
  "POST /delete-user",
]);

/** `METHOD /path` relative to /api/auth, for comparison with AUTH_ROUTES. */
export function authRouteKey(method: string, pathname: string): string {
  const path = pathname.replace(/^\/api\/auth/, "").replace(/\/+$/, "") || "/";
  return `${method.toUpperCase()} ${path}`;
}

export function isAllowedAuthRoute(method: string, pathname: string): boolean {
  return AUTH_ROUTES.has(authRouteKey(method, pathname));
}

/** Deleting the account requires a fresh sign-in (seconds). */
export const FRESH_SESSION_SECONDS = 5 * 60;

/** Session lifetime (seconds). */
export const SESSION_EXPIRES_IN = 30 * 24 * 60 * 60;

/** Cookie proving the user accepted the terms on the "Criar conta" screen (10 minutes). */
export const CONSENT_COOKIE = "pp_consent";
export const CONSENT_COOKIE_MAX_AGE = 10 * 60;

/** Maximum body size for auth requests. */
export const AUTH_BODY_MAX_BYTES = 8 * 1024;

/** Apple client secret lifetime (Apple's maximum: 6 months). */
export const APPLE_SECRET_TTL_SECONDS = 180 * 24 * 60 * 60;
