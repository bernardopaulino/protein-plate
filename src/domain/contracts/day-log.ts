import { z } from "zod";
import { isCalendarDate } from "../day-log";

/** A local date, YYYY-MM-DD, that exists (the server also checks it is around today). */
export const localDateSchema = z.string().refine(isCalendarDate);

/** "Comi isto hoje": the person's local date and the revision of the day on screen. */
export const logDayInputSchema = z
  .object({ date: localDateSchema, revision: z.number().int().min(0) })
  .strict();

export const unlogDayInputSchema = z.object({ date: localDateSchema }).strict();
