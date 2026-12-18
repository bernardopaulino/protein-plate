import type { RecipeDayRequest, RecipeErrorCode } from "@/domain/contracts/recipe";
import { mealTargets, type Meal } from "@/domain/meals";
import { once, recipeOutcomeMetric } from "@/domain/ops-metrics";
import { allowedFoods } from "@/domain/preferences";
import { dayRecipeBases } from "@/domain/recipe-day";
import { restrictionsOf } from "../services/profile";
import { errorName } from "../log";
import { reserveRecipes } from "../services/quota";
import {
  fromCacheOrLibrary,
  fromModel,
  actorQuota,
  prepareRecipe,
  quotaLimits,
  type Actor,
  type GenerateDeps,
  type GenerateResult,
  type PreparedRecipe,
} from "./generate";

export type DayRecipeResult =
  | { meal: Meal; ok: true; id: string; cached: boolean }
  | { meal: Meal; ok: false; code: RecipeErrorCode };

export type GenerateDayResult =
  | { ok: true; recipes: DayRecipeResult[] }
  | { ok: false; code: RecipeErrorCode; status: number; remaining?: number };

/**
 * Full day: one recipe per user meal, each with that meal's target and a different base (no foods
 * repeated across meals while there are alternatives). A single request counts once toward rate
 * limiting. First, at no cost, the cache and the library (in day order, without repeating the
 * protein of earlier meals); the quota only has to cover the remaining ones, which are generated in
 * parallel through the normal pipeline. If one fails, the others are kept.
 */
export async function generateRecipeDay(
  input: RecipeDayRequest,
  actor: Actor,
  deps: GenerateDeps,
): Promise<GenerateDayResult> {
  const now = deps.now ?? Date.now;
  const count = deps.count ?? (() => {});
  const { profile } = actor;
  const { db, env } = deps;
  const meals = profile.meals;
  if (meals.length === 0) return { ok: false, code: "invalid_request", status: 400 };

  const restrictions = restrictionsOf(profile);
  const equipment = input.equipment ?? profile.equipment;
  const bases = dayRecipeBases({
    meals,
    foods: allowedFoods(deps.foods, restrictions).filter((f) => f.role !== "pantry"),
    preferred: new Set(profile.likedFoods),
    preWorkoutMeal: profile.preWorkoutMeal,
    noCooking: equipment.length === 0,
    canBoil: equipment.includes("stove") || equipment.includes("microwave"),
    targets: mealTargets(profile.dailyTargetG, meals, profile.postWorkoutMeal),
    seed: Math.floor((deps.random ?? Math.random)() * 1_000_000),
  });

  const quota = await actorQuota(actor, env, now());
  const personKey = quota.key;
  if (!(await deps.rateLimit(personKey))) return { ok: false, code: "rate_limited", status: 429 };

  const results = new Map<Meal, GenerateResult>();
  const pending: { meal: Meal; prepared: PreparedRecipe }[] = [];
  // Proteins already used in the day: the library's and those in the other meals' bases (which may
  // go to the model); the library never repeats them
  const picked = new Set<string>();
  const baseProteins = (meal: Meal) =>
    (bases.get(meal) ?? []).filter((f) => f.role === "protein").map((f) => f.id);
  for (const meal of meals) {
    const avoid = new Set([...picked, ...meals.filter((m) => m !== meal).flatMap(baseProteins)]);
    const prepared = await prepareRecipe(
      {
        foodIds: [],
        meal,
        maxMinutes: input.maxMinutes,
        servings: input.servings,
        locale: input.locale,
        variant: 1,
        equipment: input.equipment,
      },
      actor,
      deps,
      bases.get(meal),
    );
    if (!prepared.ok) {
      results.set(meal, prepared);
      continue;
    }
    const ready = await fromCacheOrLibrary(prepared.value, actor, deps, avoid);
    if (ready) {
      for (const id of ready.proteinIds ?? []) picked.add(id);
      results.set(meal, ready);
    } else {
      pending.push({ meal, prepared: prepared.value });
    }
  }

  // The quota must cover the remaining ones, reserved at once (cache and library recipes don't count)
  if (pending.length > 0) {
    const reserved = await reserveRecipes(
      db,
      personKey,
      pending.length,
      quotaLimits(env, quota),
      now(),
    );
    const blocked: { code: RecipeErrorCode; status: number; remaining?: number } | null =
      reserved === null
        ? null
        : reserved.code === "service_unavailable"
          ? { code: "service_unavailable", status: 503 }
          : { code: "quota_exceeded", status: 429, remaining: reserved.remaining };
    if (blocked) {
      // Nothing came at no cost: the whole day is left for later (as before the library)
      if (results.size === 0 || [...results.values()].every((r) => !r.ok)) {
        return { ok: false, ...blocked };
      }
      for (const { meal } of pending) {
        results.set(meal, { ok: false, code: blocked.code, status: blocked.status });
      }
    } else {
      // Settled, not all: one meal failing (even with a thrown D1 error) keeps the others
      const settled = await Promise.allSettled(
        pending.map(({ prepared }) => fromModel(prepared, personKey, deps, count)),
      );
      for (const [i, outcome] of settled.entries()) {
        const { meal } = pending[i]!;
        if (outcome.status === "fulfilled") {
          results.set(meal, outcome.value);
        } else {
          (deps.log ?? (() => {}))({
            msg: "recipe_day_meal_failed",
            error: errorName(outcome.reason),
          });
          results.set(meal, { ok: false, code: "generation_failed", status: 500 });
        }
      }
    }
  }

  const recipes = meals.map((meal): DayRecipeResult => {
    // Every meal got a result above; a missing one counts as a failed generation, never a crash
    const result = results.get(meal) ?? { ok: false, code: "generation_failed", status: 500 };
    count(once(recipeOutcomeMetric(result)));
    return result.ok
      ? { meal, ok: true, id: result.id, cached: result.cached }
      : { meal, ok: false, code: result.code };
  });
  return { ok: true, recipes };
}
