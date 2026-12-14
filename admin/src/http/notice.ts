import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cookieName, cookieOptions } from "./cookies";
import { flash } from "../ui/layout";
import type { AdminEnv } from "../types";

/**
 * The notice after an action (POST, 303, GET): it goes in a single-use cookie (cookies.ts) that
 * only a valid POST creates, and never in the URL, so an outside link can't show a fake notice. It
 * only carries the notice type, the account and the number of sessions (or whether there was health
 * data to delete), from a closed list; it lasts one minute and is cleared by the first page that
 * reads it.
 */

export const NOTICE_COOKIE = "pp-admin-notice";

export type Notice =
  | { kind: "sessions"; userId: string; count: number }
  | { kind: "health"; userId: string; removed: boolean }
  | { kind: "deleted" };

const VALUE =
  /^(?:sessions\.(\d{1,4})\.([A-Za-z0-9_-]{1,64})|(deleted)|health\.([01])\.([A-Za-z0-9_-]{1,64}))$/;

function encode(notice: Notice): string {
  if (notice.kind === "sessions") return `sessions.${notice.count}.${notice.userId}`;
  if (notice.kind === "health") return `health.${notice.removed ? 1 : 0}.${notice.userId}`;
  return "deleted";
}

function decode(value: string): Notice | null {
  const m = VALUE.exec(value);
  if (!m) return null;
  if (m[1] && m[2]) return { kind: "sessions", count: Number(m[1]), userId: m[2] };
  if (m[4] && m[5]) return { kind: "health", removed: m[4] === "1", userId: m[5] };
  return m[3] ? { kind: "deleted" } : null;
}

function text(notice: Notice): string {
  if (notice.kind === "deleted") return "Conta apagada, com todos os dados.";
  if (notice.kind === "health") {
    return notice.removed
      ? "Dados de saúde apagados: o peso, as alergias e o consentimento."
      : "A conta não tinha dados de saúde.";
  }
  if (notice.count === 0) return "A conta não tinha sessões ativas.";
  return notice.count === 1 ? "1 sessão terminada." : `${notice.count} sessões terminadas.`;
}

/** Stores the notice for the page after the redirect. */
export function setNotice(c: Context<AdminEnv>, notice: Notice): void {
  setCookie(c, cookieName(c, NOTICE_COOKIE), encode(notice), {
    ...cookieOptions(c),
    maxAge: 60,
  });
}

/**
 * This page's notice (HTML), if there's one for it: the sessions one only on that account's detail
 * page, the deleted-account one only on the list. Reads it once and deletes it.
 */
export function takeNotice(c: Context<AdminEnv>, page: { userId: string } | "users"): string {
  const name = cookieName(c, NOTICE_COOKIE);
  const value = getCookie(c, name);
  if (value === undefined) return "";
  deleteCookie(c, name, cookieOptions(c));
  const notice = decode(value);
  if (!notice) return "";
  const forThisPage =
    notice.kind === "deleted"
      ? page === "users"
      : page !== "users" && page.userId === notice.userId;
  return forThisPage ? flash(text(notice)) : "";
}
