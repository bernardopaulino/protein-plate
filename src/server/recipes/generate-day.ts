import type { RecipeDayRequest, RecipeErrorCode } from "@/domain/contracts/recipe";
import { mealTargets, type Meal } from "@/domain/meals";
import { once, recipeOutcomeMetric, type OpsCounts } from "@/domain/ops-metrics";
import { allowedFoods } from "@/domain/preferences";
import { recipeFoodIds } from "@/domain/recipe-base";
import { dayRecipeBases } from "@/domain/recipe-day";
import { recipeTarget } from "@/domain/recipe-options";
import type { PlanItemInput } from "@/domain/contracts/plan";
import { restrictionsOf } from "../services/profile";
import { errorName } from "../log";
import { recipeLimits, reserveRecipes } from "../services/quota";
import {
  fromCacheOrLibrary,
  fromModel,
  actorQuota,
  prepareRecipe,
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

/** What the fast part of a full day leaves for the model: the meals still without a recipe. */
export interface DayPlan {
  meals: Meal[];
  /** Meals already settled at no cost (cache, library) or refused (base, quota). */
  ready: Map<Meal, GenerateResult>;
  /** Meals with their quota reserved, to send to the model. */
  pending: { meal: Meal; prepared: PreparedRecipe }[];
  personKey: string;
}

export type DayPlanResult =
  | ({ ok: true } & DayPlan)
  | { ok: false; code: RecipeErrorCode; status: number; remaining?: number };

/**
 * Full day, the fast part (only D1, no model): each meal's recipe is made with the foods it has
 * (`items`) and aims for its target; for an empty meal the app picks the base (without repeating
 * foods across meals while there are alternatives). `input.meals` limits it to some of the meals.
 * Rate limiting once for the whole day; then, at no cost, the cache and the library (in day order, without
 * repeating the protein of earlier meals); then the quota for the remaining ones, reserved at once.
 * Refusals that concern the whole request (rate limit, quota with nothing free) come back here, so
 * the caller can answer them right away.
 */
export async function planRecipeDay(
  input: RecipeDayRequest,
  actor: Actor,
  deps: GenerateDeps,
  items: readonly PlanItemInput[] = [],
): Promise<DayPlanResult> {
  const now = deps.now ?? Date.now;
  const { profile } = actor;
  const { db, env } = deps;
  const wanted = input.meals;
  const meals = wanted ? profile.meals.filter((m) => wanted.includes(m)) : profile.meals;
  if (meals.length === 0) return { ok: false, code: "invalid_request", status: 400 };

  const restrictions = restrictionsOf(profile);
  const equipment = input.equipment ?? profile.equipment;
  const own = new Map(meals.map((meal) => [meal, recipeFoodIds(items, meal)]));
  const bases = dayRecipeBases({
    meals: meals.filter((meal) => !own.get(meal)?.length),
    foods: allowedFoods(deps.foods, restrictions).filter((f) => f.role !== "pantry"),
    preferred: new Set(profile.likedFoods),
    preWorkoutMeal: profile.preWorkoutMeal,
    noCooking: equipment.length === 0,
    canBoil: equipment.includes("stove") || equipment.includes("microwave"),
    targets: new Map(
      [...mealTargets(profile.dailyTargetG, profile.meals, profile.postWorkoutMeal)].map(
        ([meal, g]) => [meal, recipeTarget(g)],
      ),
    ),
    seed: Math.floor((deps.random ?? Math.random)() * 1_000_000),
  });

  const quota = await actorQuota(actor, env, now());
  const personKey = quota.key;
  if (!(await deps.rateLimit(personKey))) return { ok: false, code: "rate_limited", status: 429 };

  const ready = new Map<Meal, GenerateResult>();
  const pending: { meal: Meal; prepared: PreparedRecipe }[] = [];
  // Proteins already used in the day: the library's and those in the other meals' bases (which may
  // go to the model); the library never repeats them
  const picked = new Set<string>();
  const baseProteins = (meal: Meal) => {
    const ids = bases.get(meal)?.map((f) => f.id) ?? own.get(meal) ?? [];
    return ids.filter((id) => deps.foodIndex.get(id)?.role === "protein");
  };
  for (const meal of meals) {
    const avoid = new Set([...picked, ...meals.filter((m) => m !== meal).flatMap(baseProteins)]);
    const prepared = await prepareRecipe(
      {
        foodIds: own.get(meal) ?? [],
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
      ready.set(meal, prepared);
      continue;
    }
    const found = await fromCacheOrLibrary(prepared.value, actor, deps, avoid);
    if (found) {
      for (const id of found.proteinIds ?? []) picked.add(id);
      ready.set(meal, found);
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
      recipeLimits(env, quota),
      now(),
    );
    if (reserved) {
      const blocked =
        reserved.code === "service_unavailable"
          ? { code: "service_unavailable" as const, status: 503 }
          : { code: "quota_exceeded" as const, status: 429, remaining: reserved.remaining };
      // Nothing came at no cost: the whole day is left for later (as before the library)
      if (ready.size === 0 || [...ready.values()].every((r) => !r.ok)) {
        return { ok: false, ...blocked };
      }
      for (const { meal } of pending) {
        ready.set(meal, { ok: false, code: blocked.code, status: blocked.status });
      }
      return { ok: true, meals, ready, pending: [], personKey };
    }
  }
  return { ok: true, meals, ready, pending, personKey };
}

/**
 * Full day, the slow part: the pending meals go to the model in parallel, through the normal
 * pipeline (each one gives back its quota if it fails). One failing (even with a thrown D1 error)
 * keeps the others. `onMeal` hears each meal as soon as it settles.
 */
export async function runPendingMeals(
  plan: DayPlan,
  deps: GenerateDeps,
  onMeal: (meal: Meal, result: GenerateResult) => Promise<void> = async () => {},
): Promise<Map<Meal, GenerateResult>> {
  const count = deps.count ?? (() => {});
  const results = new Map(plan.ready);
  await Promise.all(
    plan.pending.map(async ({ meal, prepared }) => {
      let result: GenerateResult;
      try {
        result = await fromModel(prepared, plan.personKey, deps, count);
      } catch (err) {
        (deps.log ?? (() => {}))({ msg: "recipe_day_meal_failed", error: errorName(err) });
        result = { ok: false, code: "generation_failed", status: 500 };
      }
      results.set(meal, result);
      await onMeal(meal, result);
    }),
  );
  return results;
}

/** The day in meal order, counting each meal's outcome once. */
export function dayResults(
  meals: readonly Meal[],
  results: ReadonlyMap<Meal, GenerateResult>,
  count: (metrics: OpsCounts) => void = () => {},
): DayRecipeResult[] {
  return meals.map((meal): DayRecipeResult => {
    // Every meal got a result; a missing one counts as a failed generation, never a crash
    const result = results.get(meal) ?? { ok: false, code: "generation_failed", status: 500 };
    count(once(recipeOutcomeMetric(result)));
    return result.ok
      ? { meal, ok: true, id: result.id, cached: result.cached }
      : { meal, ok: false, code: result.code };
  });
}

/** Full day in one go (the fast part, then the model): for tests and callers that can wait. */
export async function generateRecipeDay(
  input: RecipeDayRequest,
  actor: Actor,
  deps: GenerateDeps,
  items: readonly PlanItemInput[] = [],
): Promise<GenerateDayResult> {
  const plan = await planRecipeDay(input, actor, deps, items);
  if (!plan.ok) return plan;
  const results = await runPendingMeals(plan, deps);
  return { ok: true, recipes: dayResults(plan.meals, results, deps.count) };
}
