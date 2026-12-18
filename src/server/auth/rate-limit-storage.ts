import type { BetterAuthOptions } from "better-auth";
import { sql } from "drizzle-orm";
import type { Db } from "../db/client-core";
import { rateLimit } from "../db/auth-schema";
import { quotaKey } from "../services/quota";

type RateLimitStorage = NonNullable<NonNullable<BetterAuthOptions["rateLimit"]>["customStorage"]>;

/**
 * Better Auth rate limiting stored in D1 without the IP. Better Auth's own database storage keeps
 * keys as `<ip>|<path>`, in plaintext; here the key is an HMAC with a daily key (the same scheme as
 * the recipe quotas), so the table only ever holds hashes. One conditional upsert records the
 * request and resets an elapsed window, so concurrent requests can't slip past a stale read.
 */
export function hashedRateLimitStorage(
  db: Db,
  secret: string,
  now: () => number = Date.now,
): RateLimitStorage {
  return {
    async consume(key, rule) {
      const at = now();
      const windowMs = rule.window * 1000;
      const hashed = await quotaKey(secret, `auth:${key}`, at);
      const elapsed = sql`${rateLimit.lastRequest} <= ${at - windowMs}`;
      const [row] = await db
        .insert(rateLimit)
        .values({ id: hashed, key: hashed, count: 1, lastRequest: at })
        .onConflictDoUpdate({
          target: rateLimit.key,
          set: {
            count: sql`CASE WHEN ${elapsed} THEN 1 ELSE ${rateLimit.count} + 1 END`,
            // last_request marks the start of the current window
            lastRequest: sql`CASE WHEN ${elapsed} THEN ${at} ELSE ${rateLimit.lastRequest} END`,
          },
        })
        .returning({ count: rateLimit.count, lastRequest: rateLimit.lastRequest });
      if (!row || row.count <= rule.max) return { allowed: true, retryAfter: null };
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((row.lastRequest + windowMs - at) / 1000)),
      };
    },
  };
}
