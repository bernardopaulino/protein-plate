import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import type { RecipeErrorCode } from "@/domain/contracts/recipe";
import type { Meal } from "@/domain/meals";
import type { Db } from "../db/client-core";
import { recipeJobMeals, recipeJobs } from "../db/schema";
import type { GenerateResult } from "./generate";

/** Past this, a meal still pending won't settle (the isolate that ran it is gone): it failed. */
export const JOB_STALE_MS = 60_000;
/** Jobs are kept one day (the cron deletes older ones; the day's recipes stay in the history). */
export const JOB_RETENTION_MS = 24 * 60 * 60 * 1000;

export const JOB_ID = /^[0-9a-f]{24}$/;

export type JobMeal =
  | { meal: Meal; status: "pending" }
  | { meal: Meal; status: "ok"; id: string }
  | { meal: Meal; status: "failed"; code: RecipeErrorCode };

export interface DayJob {
  meals: JobMeal[];
  done: boolean;
}

const row = (result: GenerateResult) =>
  result.ok
    ? { status: "ok" as const, recipeId: result.id, code: null }
    : { status: "failed" as const, recipeId: null, code: result.code };

/**
 * A new full-day job: the meals already settled (cache, library, refusals) are written as they are,
 * the others as pending, all in one batch. Returns the job's id.
 */
export async function createDayJob(
  db: Db,
  userId: string,
  meals: readonly Meal[],
  ready: ReadonlyMap<Meal, GenerateResult>,
  now = Date.now(),
): Promise<string> {
  const id = [...crypto.getRandomValues(new Uint8Array(12))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const job = db.insert(recipeJobs).values({ id, userId, createdAt: now });
  const rows = meals.map((meal, position) => {
    const result = ready.get(meal);
    return db.insert(recipeJobMeals).values({
      jobId: id,
      meal,
      position,
      ...(result ? row(result) : { status: "pending" as const, recipeId: null, code: null }),
    });
  });
  await db.batch([job, ...rows]);
  return id;
}

/** One meal settled: its own row, so meals finishing at the same time never overwrite each other. */
export async function settleJobMeal(
  db: Db,
  jobId: string,
  meal: Meal,
  result: GenerateResult,
): Promise<void> {
  await db
    .update(recipeJobMeals)
    .set(row(result))
    .where(and(eq(recipeJobMeals.jobId, jobId), eq(recipeJobMeals.meal, meal)));
}

/**
 * The job as its owner sees it (null when it isn't theirs or doesn't exist). A meal pending for
 * longer than JOB_STALE_MS shows as failed: its quota was given back by the model call if that call
 * ended, and if the isolate died first, it is lost (a rare case, at most one recipe per meal).
 */
export async function loadDayJob(
  db: Db,
  userId: string,
  jobId: string,
  now = Date.now(),
): Promise<DayJob | null> {
  if (!JOB_ID.test(jobId)) return null;
  const rows = await db
    .select({
      createdAt: recipeJobs.createdAt,
      meal: recipeJobMeals.meal,
      status: recipeJobMeals.status,
      recipeId: recipeJobMeals.recipeId,
      code: recipeJobMeals.code,
    })
    .from(recipeJobs)
    .innerJoin(recipeJobMeals, eq(recipeJobMeals.jobId, recipeJobs.id))
    .where(and(eq(recipeJobs.id, jobId), eq(recipeJobs.userId, userId)))
    .orderBy(asc(recipeJobMeals.position));
  if (rows.length === 0) return null;
  const stale = now - (rows[0]?.createdAt ?? now) > JOB_STALE_MS;
  const meals = rows.map((r): JobMeal => {
    if (r.status === "ok" && r.recipeId) return { meal: r.meal, status: "ok", id: r.recipeId };
    if (r.status === "failed" || stale) {
      return { meal: r.meal, status: "failed", code: r.code ?? "generation_failed" };
    }
    return { meal: r.meal, status: "pending" };
  });
  return { meals, done: meals.every((m) => m.status !== "pending") };
}

/**
 * The person's latest job with meals still being generated, or null: whoever opens a ready recipe
 * and comes back, or reloads, keeps following the others.
 */
export async function loadPendingDayJob(
  db: Db,
  userId: string,
  now = Date.now(),
): Promise<{ id: string; meals: Meal[] } | null> {
  const rows = await db
    .select({ id: recipeJobs.id, meal: recipeJobMeals.meal })
    .from(recipeJobs)
    .innerJoin(recipeJobMeals, eq(recipeJobMeals.jobId, recipeJobs.id))
    .where(
      and(
        eq(recipeJobs.userId, userId),
        gte(recipeJobs.createdAt, now - JOB_STALE_MS),
        eq(recipeJobMeals.status, "pending"),
      ),
    )
    .orderBy(desc(recipeJobs.createdAt), asc(recipeJobMeals.position));
  const id = rows[0]?.id;
  return id ? { id, meals: rows.filter((r) => r.id === id).map((r) => r.meal) } : null;
}

/** For the cron: jobs older than a day go (their meal rows cascade). */
export function expiredJobs(db: Db, now = Date.now()) {
  return db.delete(recipeJobs).where(lt(recipeJobs.createdAt, now - JOB_RETENTION_MS));
}
