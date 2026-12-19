import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client-core";
import { usageCounters } from "../db/schema";
import { isDemoUser } from "@/domain/demo";
import type { AppEnv } from "@/lib/env";
import { utcDay } from "./cleanup";

const encoder = new TextEncoder();

async function hmacHex(key: string | ArrayBuffer, message: string): Promise<string> {
  const raw = typeof key === "string" ? encoder.encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Quota key: HMAC with a daily key derived from IP_HASH_SECRET and the date. The IP (or user id) is
 * never stored; the next day, keys can no longer be linked to yesterday's.
 */
export async function quotaKey(secret: string, subject: string, now = Date.now()): Promise<string> {
  const dailyKey = await hmacHex(secret, `quota:${utcDay(now)}`);
  return hmacHex(dailyKey, subject);
}

export const GLOBAL_KEY = "global";

/**
 * Whose recipe quota a request spends, and how much it holds. An account spends its own; the shared
 * demo account spends one per visitor IP (HMAC, like everything here) with a smaller limit, so one
 * visitor can't use up the demo for everyone. Without an IP (local), the demo shares one quota.
 */
export async function recipeQuota(
  env: Pick<AppEnv, "IP_HASH_SECRET" | "QUOTA_USER" | "QUOTA_DEMO">,
  userId: string,
  ip: string | null,
  now = Date.now(),
): Promise<{ key: string; limit: number }> {
  if (isDemoUser(userId)) {
    const subject = ip ? `demo-ip:${ip}` : `user:${userId}`;
    return { key: await quotaKey(env.IP_HASH_SECRET, subject, now), limit: env.QUOTA_DEMO };
  }
  return { key: await quotaKey(env.IP_HASH_SECRET, `user:${userId}`, now), limit: env.QUOTA_USER };
}

export async function usageCount(db: Db, key: string, now = Date.now()): Promise<number> {
  const [row] = await db
    .select({ count: usageCounters.count })
    .from(usageCounters)
    .where(and(eq(usageCounters.keyHash, key), eq(usageCounters.day, utcDay(now))));
  return row?.count ?? 0;
}

/**
 * Reserves `n` units under `key` atomically: one conditional upsert, so parallel requests can never
 * go past `limit` (a read-then-count would let them all through before any is counted). Returns
 * whether the reservation was made; when it wasn't, nothing changed.
 */
export async function reserveUsage(
  db: Db,
  key: string,
  n: number,
  limit: number,
  now = Date.now(),
): Promise<boolean> {
  if (n > limit) return false;
  const rows = await db
    .insert(usageCounters)
    .values({ keyHash: key, day: utcDay(now), count: n })
    .onConflictDoUpdate({
      target: [usageCounters.keyHash, usageCounters.day],
      set: { count: sql`${usageCounters.count} + ${n}` },
      setWhere: sql`${usageCounters.count} + ${n} <= ${limit}`,
    })
    .returning({ count: usageCounters.count });
  return rows.length > 0;
}

/** Gives back `n` units reserved under `key` today (never below zero). */
export async function releaseUsage(
  db: Db,
  key: string,
  n: number,
  now = Date.now(),
): Promise<void> {
  await db
    .update(usageCounters)
    .set({ count: sql`max(0, ${usageCounters.count} - ${n})` })
    .where(and(eq(usageCounters.keyHash, key), eq(usageCounters.day, utcDay(now))));
}

export type QuotaBlock = { code: "service_unavailable" | "quota_exceeded"; remaining?: number };

/**
 * Reserves `n` new recipes: first the daily total (it caps what the model can cost, so it is never
 * given back, not even when the model fails), then the person's quota (given back on failure, so a
 * failed recipe doesn't cost the person anything). Returns null when both were reserved.
 */
export async function reserveRecipes(
  db: Db,
  personKey: string,
  n: number,
  limits: { global: number; person: number },
  now = Date.now(),
): Promise<QuotaBlock | null> {
  if (!(await reserveUsage(db, GLOBAL_KEY, n, limits.global, now))) {
    return { code: "service_unavailable" };
  }
  if (!(await reserveUsage(db, personKey, n, limits.person, now))) {
    await releaseUsage(db, GLOBAL_KEY, n, now);
    const used = await usageCount(db, personKey, now);
    return { code: "quota_exceeded", remaining: Math.max(0, limits.person - used) };
  }
  return null;
}
