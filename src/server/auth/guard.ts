import "server-only";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getDb } from "../db/client";
import { loadProfile, type Profile } from "../services/profile";
import { getSession, type AppSession } from "./session";

/** Internal paths accepted in `?next=` (never an external URL). */
export function safeNext(value: unknown, fallback = "/refeicoes"): string {
  if (typeof value !== "string") return fallback;
  return /^\/(?!\/)[a-zA-Z0-9\-/]*$/.test(value) && value.length <= 80 ? value : fallback;
}

/** Signed-in pages: without a session, go to /entrar (and come back here afterwards). */
export async function requireSession(locale: Locale, next: string): Promise<AppSession> {
  const session = await getSession();
  // `return`: the navigation's redirect returns never, but TS only narrows after it this way
  if (!session) {
    return redirect({ href: `/entrar?next=${encodeURIComponent(safeNext(next))}`, locale });
  }
  return session;
}

/**
 * App pages: signed in and welcome form completed. Without a completed profile, go to /comecar
 * before anything else.
 */
export async function requireProfile(
  locale: Locale,
  next: string,
): Promise<{ session: AppSession; profile: Profile }> {
  const session = await requireSession(locale, next);
  const profile = await loadProfile(getDb(), session.user.id);
  if (!profile?.onboardedAt) return redirect({ href: "/comecar", locale });
  return { session, profile };
}
