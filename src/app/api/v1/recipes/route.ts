import {
  recipeRequestSchema,
  type RecipeErrorCode,
  type RecipeResponse,
} from "@/domain/contracts/recipe";
import { once, recipeOutcomeMetric } from "@/domain/ops-metrics";
import { FOOD_DATA_VERSION } from "@/content/foods.generated";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { getSession } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getBindings, getEnv } from "@/server/env";
import { errorName, withContext, type Log } from "@/server/log";
import { countRequestOps } from "@/server/services/request-ops";
import { generateRecipe } from "@/server/recipes/generate";
import { readRecipeBody } from "@/server/http/read-body";
import { loadProfile } from "@/server/services/profile";
import { setMealRecipe } from "@/server/services/meal-recipes";
import { recordRecipeHistory } from "@/server/services/user-recipes";

export const dynamic = "force-dynamic";

function json(body: RecipeResponse, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Rejected before the pipeline (which counts its own outcomes). */
function reject(code: RecipeErrorCode, status: number) {
  countRequestOps(once(recipeOutcomeMetric({ ok: false, code })));
  return json({ ok: false, code }, status);
}

/** POST /api/v1/recipes: public contract (also for the future app). Requires sign-in and a profile. */
export async function POST(request: Request) {
  const log = withContext({ route: "/api/v1/recipes", requestId: crypto.randomUUID() });
  try {
    return await handle(request, log);
  } catch (err) {
    // Unexpected error: count it and log only the name (the message may carry request data); the
    // response is still Next's own (the contract has no code for this)
    countRequestOps({ "recipes.5xx": 1 });
    log({ level: "error", msg: "recipe_unhandled", name: errorName(err) });
    throw err;
  }
}

async function handle(request: Request, log: Log) {
  const started = Date.now();
  const env = getEnv();
  const body = await readRecipeBody(request);
  if (!body.ok) return reject("invalid_request", body.status);
  const parsed = recipeRequestSchema.safeParse(body.raw);
  if (!parsed.success) return reject("invalid_request", 400);

  const session = await getSession();
  if (!session) return reject("unauthorized", 401);
  const db = getDb();
  const profile = await loadProfile(db, session.user.id);
  if (!profile?.onboardedAt) return reject("onboarding_required", 403);

  const bindings = getBindings();
  const result = await generateRecipe(
    parsed.data,
    { userId: session.user.id, profile, ip: request.headers.get("cf-connecting-ip") },
    {
      db,
      env,
      foods: CATALOG,
      foodIndex: FOOD_INDEX,
      foodDataVersion: FOOD_DATA_VERSION,
      rateLimit: async (key) => (await bindings.RECIPE_LIMITER.limit({ key })).success,
      log,
      count: countRequestOps,
    },
  );

  log({
    msg: "recipe_request",
    status: result.ok ? 200 : result.status,
    code: result.ok ? undefined : result.code,
    cached: result.ok ? result.cached : undefined,
    ms: Date.now() - started,
  });
  if (!result.ok) return json({ ok: false, code: result.code }, result.status);
  // It becomes that meal's recipe and enters the user's list, even when it came from the cache: here
  // and not in a second request, so it isn't lost if the page closes meanwhile
  await Promise.all([
    setMealRecipe(db, session.user.id, parsed.data.meal, result.id),
    recordRecipeHistory(db, session.user.id, result.id),
  ]);
  return json({ ok: true, id: result.id, cached: result.cached }, 200);
}
