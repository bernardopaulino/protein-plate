import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { cookieName, cookieOptions } from "./cookies";
import type { AdminEnv } from "../types";

/**
 * Protects the action forms (ending sessions, deleting health data or an account) against
 * cross-site request forgery, as in the Rejection Quest back office: the form token must match the
 * cookie's (cookies.ts: `__Host-` over HTTPS, HttpOnly and SameSite=Strict), the request must carry
 * the back office's own origin, and the browser must not report it as coming from another site.
 */

/** The cookie name on http://localhost, where the browser doesn't accept `__Host-`. */
export const CSRF_COOKIE_LOCAL = "pp-admin-csrf";
export const CSRF_COOKIE = `__Host-${CSRF_COOKIE_LOCAL}`;
export const CSRF_FIELD = "csrf";

/** 32 random bytes in base64url (43 characters). */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** This browser's token for the page's forms (creates the cookie if missing). */
export function csrfToken(c: Context<AdminEnv>): string {
  const name = cookieName(c, CSRF_COOKIE_LOCAL);
  const current = getCookie(c, name);
  if (current && TOKEN.test(current)) return current;
  const token = newToken();
  setCookie(c, name, token, cookieOptions(c));
  return token;
}

/** Constant-time comparison (the lengths are already equal once both pass TOKEN). */
function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** A form POST is only valid if it comes from this site, with the right token. */
export function validCsrf(c: Context<AdminEnv>, formToken: unknown): boolean {
  const origin = c.req.header("Origin");
  if (!origin || origin !== new URL(c.req.url).origin) return false;
  const site = c.req.header("Sec-Fetch-Site");
  if (site !== undefined && site !== "same-origin") return false;
  const cookie = getCookie(c, cookieName(c, CSRF_COOKIE_LOCAL));
  return (
    typeof formToken === "string" &&
    cookie !== undefined &&
    TOKEN.test(cookie) &&
    TOKEN.test(formToken) &&
    sameToken(cookie, formToken)
  );
}
