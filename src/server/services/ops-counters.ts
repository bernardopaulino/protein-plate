import { lt, sql } from "drizzle-orm";
import { opsDay, type OpsCounts } from "@/domain/ops-metrics";
import type { Db } from "../db/client-core";
import { opsCounters } from "../db/schema";
import { errorName, log } from "../log";

/**
 * Daily ops counters for the backoffice (names in src/domain/ops-metrics.ts): only names and daily
 * totals, written after the response (waitUntil), in a single batch with whatever is pending. The
 * ones that can come in bursts at no cost to the requester (sign-in 4xx, rejected actions) stay in
 * memory and are written at most once a minute per isolate: a loop of invalid requests doesn't
 * flood D1 with writes. The others (recipes, server errors) are written right away: with little
 * traffic, an isolate may die without another request to write what was left in memory. A failure
 * to write them never affects the request. No `server-only`: the cron uses this module too.
 */

/** How many days the counters are kept (the cron deletes older ones). */
export const OPS_RETENTION_DAYS = 90;

/** Only with BATCHED counters: at most one write per isolate within this interval. */
export const OPS_FLUSH_INTERVAL_MS = 60_000;

/** Counters that wait for the interval (they may come in bursts of requests without a session). */
export const BATCHED: ReadonlySet<string> = new Set([
  "auth.400",
  "auth.401",
  "auth.403",
  "auth.404",
  "auth.413",
  "auth.429",
  "actions.rejected",
]);

const DAY_MS = 86_400_000;

/** Where to write: the request's D1 and its waitUntil (without an ExecutionContext, writes now). */
export interface OpsTarget {
  db: Db;
  waitUntil?: (promise: Promise<unknown>) => void;
}

/** What this isolate hasn't written yet: day → name → total. */
const pending = new Map<string, Map<string, number>>();
let lastFlushAt = 0;

/** Adds the (day, name) rows in D1 (upsert: one row per day and name), in a single batch. */
async function writeOps(
  db: Db,
  rows: { day: string; metric: string; count: number }[],
): Promise<void> {
  const upserts = rows
    .filter((r) => r.count > 0)
    .map((r) =>
      db
        .insert(opsCounters)
        .values(r)
        .onConflictDoUpdate({
          target: [opsCounters.day, opsCounters.metric],
          set: { count: sql`${opsCounters.count} + excluded.count` },
        }),
    );
  const [first, ...rest] = upserts;
  if (first) await db.batch([first, ...rest]);
}

/** Adds the day's counters and writes them now (outside requests, e.g. tests). */
export async function countOps(db: Db, metrics: OpsCounts, now = Date.now()): Promise<void> {
  const day = opsDay(now);
  await writeOps(
    db,
    Object.entries(metrics).map(([metric, count]) => ({ day, metric, count })),
  );
}

/** Writes what is pending in this isolate and clears it. */
export async function flushOps(db: Db): Promise<void> {
  const rows = [...pending].flatMap(([day, metrics]) =>
    [...metrics].map(([metric, count]) => ({ day, metric, count })),
  );
  pending.clear();
  await writeOps(db, rows);
}

/**
 * Adds in memory and writes everything pending after the response: right away if there is a
 * counter outside BATCHED; otherwise at most once a minute (waitUntil; without an ExecutionContext,
 * the write starts now, without awaiting it).
 */
export function deferOps(target: OpsTarget, metrics: OpsCounts, now = Date.now()): void {
  const day = opsDay(now);
  const forDay = pending.get(day) ?? new Map<string, number>();
  for (const [metric, n] of Object.entries(metrics)) {
    if (n > 0) forDay.set(metric, (forDay.get(metric) ?? 0) + n);
  }
  pending.set(day, forDay);
  const urgent = Object.entries(metrics).some(
    ([metric, n]) => (n ?? 0) > 0 && !BATCHED.has(metric),
  );
  if (!urgent && now - lastFlushAt < OPS_FLUSH_INTERVAL_MS) return;
  lastFlushAt = now;
  const write = flushOps(target.db).catch((err: unknown) => {
    // Name only: a D1 error message may carry the query parameters
    log({ level: "error", msg: "ops_counters_failed", name: errorName(err) });
  });
  target.waitUntil?.(write);
}

/** For the hourly cleanup: the days past the retention period. */
export function expiredOpsRows(db: Db, now: number) {
  return db
    .delete(opsCounters)
    .where(lt(opsCounters.day, opsDay(now - OPS_RETENTION_DAYS * DAY_MS)));
}
