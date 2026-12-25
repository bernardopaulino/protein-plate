import { after } from "next/server";
import {
  recipeDayRequestSchema,
  type RecipeDayResponse,
  type RecipeErrorCode,
} from "@/domain/contracts/recipe";
import type { Meal } from "@/domain/meals";
import { once, recipeOutcomeMetric } from "@/domain/ops-metrics";
import { FOOD_DATA_VERSION } from "@/content/foods.generated";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { getSession } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getBindings, getEnv } from "@/server/env";
import { errorName, withContext, type Log } from "@/server/log";
import { countRequestOps } from "@/server/services/request-ops";
import { createDayJob, settleJobMeal } from "@/server/recipes/day-jobs";
import type { GenerateResult } from "@/server/recipes/generate";
import { dayResults, planRecipeDay, runPendingMeals } from "@/server/recipes/generate-day";
import { readRecipeBody } from "@/server/http/read-body";
import { itemsForProfile, loadDayState } from "@/server/services/day";
import { setMealRecipe } from "@/server/services/meal-recipes";
import { loadProfile } from "@/server/services/profile";
import { recordRecipeHistory } from "@/server/services/user-recipes";

export const dynamic = "force-dynamic";

function json(body: RecipeDayResponse, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function reject(code: RecipeErrorCode, status: number, remaining?: number) {
  countRequestOps(once(recipeOutcomeMetric({ ok: false, code })));
  return json({ ok: false, code, ...(remaining !== undefined ? { remaining } : {}) }, status);
}

/**
 * POST /api/v1/recipes/day: one recipe for each of the user's meals (or the ones asked for), with the
 * foods it has. The fast part (cache, library, quota) runs here, so refusals come right away; the
 * model calls run after the response (`after`) and the browser follows the job (202 + `jobId`, then
 * GET /api/v1/recipes/day/<jobId>). Each recipe goes into its meal as soon as it is ready.
 */
export async function POST(request: Request) {
  const log = withContext({ route: "/api/v1/recipes/day", requestId: crypto.randomUUID() });
  try {
    return await handle(request, log);
  } catch (err) {
    countRequestOps({ "recipes.5xx": 1 });
    log({ level: "error", msg: "day_unhandled", name: errorName(err) });
    throw err;
  }
}

async function handle(request: Request, log: Log) {
  const started = Date.now();
  const env = getEnv();
  const body = await readRecipeBody(request);
  if (!body.ok) return reject("invalid_request", body.status);
  const parsed = recipeDayRequestSchema.safeParse(body.raw);
  if (!parsed.success) return reject("invalid_request", 400);

  const session = await getSession();
  if (!session) return reject("unauthorized", 401);
  const db = getDb();
  const [profile, stored] = await Promise.all([
    loadProfile(db, session.user.id),
    loadDayState(db, session.user.id),
  ]);
  if (!profile?.onboardedAt) return reject("onboarding_required", 403);

  const bindings = getBindings();
  const userId = session.user.id;
  const deps = {
    db,
    env,
    foods: CATALOG,
    foodIndex: FOOD_INDEX,
    foodDataVersion: FOOD_DATA_VERSION,
    rateLimit: async (key: string) => (await bindings.RECIPE_LIMITER.limit({ key })).success,
    log,
    count: countRequestOps,
  };
  const plan = await planRecipeDay(
    parsed.data,
    { userId, profile, ip: request.headers.get("cf-connecting-ip") },
    deps,
    itemsForProfile(stored.items, profile, FOOD_INDEX),
  );
  if (!plan.ok) {
    log({ msg: "day_request", status: plan.status, code: plan.code, ms: Date.now() - started });
    countRequestOps(once(recipeOutcomeMetric(plan)));
    return json(
      {
        ok: false,
        code: plan.code,
        ...(plan.remaining !== undefined ? { remaining: plan.remaining } : {}),
      },
      plan.status,
    );
  }

  // A meal's recipe is in place before the job says it is ready
  const place = async (meal: Meal, result: GenerateResult) => {
    if (result.ok) await setMealRecipe(db, userId, meal, result.id);
  };
  await Promise.all([...plan.ready].map(([meal, result]) => place(meal, result)));
  const jobId = await createDayJob(db, userId, plan.meals, plan.ready);
  after(async () => {
    try {
      const results = await runPendingMeals(plan, deps, async (meal, result) => {
        await place(meal, result);
        await settleJobMeal(db, jobId, meal, result);
      });
      const recipes = dayResults(plan.meals, results, countRequestOps);
      // Added to the user's history in day order (the last meal ends up the most recent)
      for (const recipe of recipes) {
        if (recipe.ok) await recordRecipeHistory(db, userId, recipe.id);
      }
      log({
        msg: "day_job_done",
        meals: recipes.length,
        failed: recipes.filter((r) => !r.ok).length,
        ms: Date.now() - started,
      });
    } catch (err) {
      // The pending meals show as failed once the job is stale (loadDayJob)
      countRequestOps({ "recipes.5xx": 1 });
      log({ level: "error", msg: "day_job_failed", name: errorName(err) });
    }
  });
  log({ msg: "day_request", status: 202, pending: plan.pending.length, ms: Date.now() - started });
  return json({ ok: true, jobId }, 202);
}
