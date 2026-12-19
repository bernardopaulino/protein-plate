import type { FoodIndex } from "./food";
import type { Meal } from "./meals";
import { totalProtein } from "./protein";

/*
 * "Comi isto hoje": an optional mark that the person ate their day on a date. It keeps a snapshot
 * of the day (foods, portions and the protein the app calculated), never a meal-by-meal diary.
 */

const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** How many days the week strip shows, today included. */
export const WEEK_DAYS = 7;

/** A calendar date (YYYY-MM-DD) that exists: 2026-02-30 doesn't. */
export function isCalendarDate(date: string): boolean {
  if (!DATE.test(date)) return false;
  const ms = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}

/** The date `days` after `date` (negative goes back). */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The person's local date comes from the browser. The server only accepts one at most a day away
 * from its own UTC date (any time zone on Earth), so a day can only be marked around "today".
 */
export function isLoggableDate(date: string, now: number): boolean {
  if (!isCalendarDate(date)) return false;
  const utc = new Date(now).toISOString().slice(0, 10);
  return date === utc || date === addDays(utc, -1) || date === addDays(utc, 1);
}

/** The WEEK_DAYS dates ending on `today`, oldest first. */
export function weekDates(today: string): string[] {
  return Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i - (WEEK_DAYS - 1)));
}

/**
 * The dates the server reads for the week strip: it doesn't know the person's time zone, so it
 * covers every local "today" possible now (UTC yesterday to tomorrow) and the 6 days before each.
 */
export function weekWindow(now: number): string[] {
  const utc = new Date(now).toISOString().slice(0, 10);
  return Array.from({ length: WEEK_DAYS + 2 }, (_, i) => addDays(utc, i - WEEK_DAYS));
}

/** A marked date: the protein of the day as it was, and the target on that date. */
export interface DayLogEntry {
  proteinG: number;
  targetG: number;
}

/** The local date of a moment in the person's time zone (in the browser). */
export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface LoggedItem {
  meal: Meal;
  foodId: string;
  portionId: string;
  count: number;
}

/** What is kept for a date: the items as they were and their protein, calculated by the app. */
export function daySnapshot(items: readonly LoggedItem[], foods: FoodIndex) {
  return {
    items: items.map(({ meal, foodId, portionId, count }) => ({ meal, foodId, portionId, count })),
    proteinG: Math.round(totalProtein(items, foods) * 10) / 10,
  };
}
