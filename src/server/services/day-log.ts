import { and, eq, inArray } from "drizzle-orm";
import { daySnapshot, weekWindow, type DayLogEntry } from "@/domain/day-log";
import type { FoodIndex } from "@/domain/food";
import type { Db } from "../db/client-core";
import { dayLogs } from "../db/schema";
import { itemsForProfile, loadDayState } from "./day";
import { loadProfile } from "./profile";

export type LogDayResult =
  { status: "ok"; entry: DayLogEntry } | { status: "no_profile" | "empty" | "stale" };

/**
 * Marks the date with the day stored in D1 (never items from the browser). `baseRevision` is the
 * revision the screen shows: a different one means the screen has changes still to save, or the
 * day changed elsewhere, and nothing is written ("stale": the screen tries again after saving).
 * Marking the same date again replaces it.
 */
export async function logDay(
  db: Db,
  userId: string,
  date: string,
  baseRevision: number,
  foods: FoodIndex,
  now = Date.now(),
): Promise<LogDayResult> {
  const [profile, day] = await Promise.all([loadProfile(db, userId), loadDayState(db, userId)]);
  if (!profile) return { status: "no_profile" };
  if (day.revision !== baseRevision) return { status: "stale" };
  const items = itemsForProfile(day.items, profile, foods);
  if (items.length === 0) return { status: "empty" };
  const { items: snapshot, proteinG } = daySnapshot(items, foods);
  const row = {
    userId,
    date,
    proteinG,
    targetG: profile.dailyTargetG,
    itemsJson: JSON.stringify(snapshot),
    createdAt: now,
  };
  await db
    .insert(dayLogs)
    .values(row)
    .onConflictDoUpdate({
      target: [dayLogs.userId, dayLogs.date],
      set: {
        proteinG: row.proteinG,
        targetG: row.targetG,
        itemsJson: row.itemsJson,
        createdAt: now,
      },
    });
  return { status: "ok", entry: { proteinG, targetG: row.targetG } };
}

/** Unmarks the date (only the person's own: the user id comes from the session). */
export async function unlogDay(db: Db, userId: string, date: string): Promise<void> {
  await db.delete(dayLogs).where(and(eq(dayLogs.userId, userId), eq(dayLogs.date, date)));
}

/** The person's marked dates among `dates`. */
export async function loadDayLogs(
  db: Db,
  userId: string,
  dates: readonly string[],
): Promise<Record<string, DayLogEntry>> {
  if (dates.length === 0) return {};
  const rows = await db
    .select({ date: dayLogs.date, proteinG: dayLogs.proteinG, targetG: dayLogs.targetG })
    .from(dayLogs)
    .where(and(eq(dayLogs.userId, userId), inArray(dayLogs.date, [...dates])));
  return Object.fromEntries(rows.map(({ date, ...entry }) => [date, entry]));
}

/** The marked dates the week strip may show, in any time zone (the page's read). */
export function loadWeekLogs(db: Db, userId: string, now = Date.now()) {
  return loadDayLogs(db, userId, weekWindow(now));
}
