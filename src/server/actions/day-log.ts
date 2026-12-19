"use server";

import { logDayInputSchema, unlogDayInputSchema } from "@/domain/contracts/day-log";
import { isLoggableDate, type DayLogEntry } from "@/domain/day-log";
import { FOOD_INDEX } from "@/content/catalog";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { logDay, unlogDay } from "../services/day-log";
import { countedAction, invalid, unauthorized, type Result } from "./shared";

// "Comi isto hoje": the user id comes from the session, the date and revision go through Zod and
// the date must be around today (isLoggableDate).

export const logDayAction = countedAction(async (input: unknown): Promise<Result<DayLogEntry>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = logDayInputSchema.safeParse(input);
  if (!parsed.success || !isLoggableDate(parsed.data.date, Date.now())) return invalid;
  const result = await logDay(
    getDb(),
    session.user.id,
    parsed.data.date,
    parsed.data.revision,
    FOOD_INDEX,
  );
  return result.status === "ok"
    ? { ok: true, data: result.entry }
    : { ok: false, code: result.status };
});

export const unlogDayAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = unlogDayInputSchema.safeParse(input);
  if (!parsed.success || !isLoggableDate(parsed.data.date, Date.now())) return invalid;
  await unlogDay(getDb(), session.user.id, parsed.data.date);
  return { ok: true, data: null };
});
