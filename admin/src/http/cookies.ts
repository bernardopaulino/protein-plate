import type { Context } from "hono";
import type { AdminEnv } from "../types";

/**
 * The back office cookies (the form token and the notice after an action). Over HTTPS (the deployed
 * back office) they carry the `__Host-` prefix (HTTPS only, this host only, no Domain), and only
 * those count. On http://localhost (development, which only uses the local bypass) the browser
 * rejects them, so there they go without the prefix or Secure. Always HttpOnly and SameSite=Strict.
 */

export const isHttps = (c: Context<AdminEnv>) => new URL(c.req.url).protocol === "https:";

/** The cookie name for this request: `__Host-<name>` over HTTPS, just the name over http. */
export function cookieName(c: Context<AdminEnv>, name: string): string {
  return isHttps(c) ? `__Host-${name}` : name;
}

export function cookieOptions(c: Context<AdminEnv>) {
  return {
    path: "/",
    secure: isHttps(c),
    httpOnly: true,
    sameSite: "Strict",
  } as const;
}
