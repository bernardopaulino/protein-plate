import { expiredJobs } from "../recipes/day-jobs";
import { lt } from "drizzle-orm";
import { rateLimit, session, verification } from "../db/auth-schema";
import type { Db } from "../db/client-core";
import { usageCounters } from "../db/schema";
import { expiredOpsRows } from "./ops-counters";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** YYYY-MM-DD (UTC) */
export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * Hourly cleanup (cron): expired sessions and verifications, Better Auth rate-limiting rows older
 * than an hour, quota counters older than 2 days and ops counters older than 90 days.
 */
export async function cleanUpExpiredRows(db: Db, now = Date.now()): Promise<void> {
  await db.batch([
    db.delete(session).where(lt(session.expiresAt, new Date(now))),
    db.delete(verification).where(lt(verification.expiresAt, new Date(now))),
    db.delete(rateLimit).where(lt(rateLimit.lastRequest, now - HOUR_MS)),
    db.delete(usageCounters).where(lt(usageCounters.day, utcDay(now - 2 * DAY_MS))),
    expiredOpsRows(db, now),
    expiredJobs(db, now),
  ]);
}
