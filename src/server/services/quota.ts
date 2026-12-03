import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client-core";
import { usageCounters } from "../db/schema";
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

export async function usageCount(db: Db, key: string, now = Date.now()): Promise<number> {
  const [row] = await db
    .select({ count: usageCounters.count })
    .from(usageCounters)
    .where(and(eq(usageCounters.keyHash, key), eq(usageCounters.day, utcDay(now))));
  return row?.count ?? 0;
}

/** Counts a new recipe under the user's key and the daily total (one round trip to D1). */
export async function countUsage(db: Db, keys: readonly string[], now = Date.now()): Promise<void> {
  const day = utcDay(now);
  const [first, ...rest] = keys.map((keyHash) =>
    db
      .insert(usageCounters)
      .values({ keyHash, day, count: 1 })
      .onConflictDoUpdate({
        target: [usageCounters.keyHash, usageCounters.day],
        set: { count: sql`${usageCounters.count} + 1` },
      }),
  );
  if (first) await db.batch([first, ...rest]);
}
