import type { LanguageModel } from "ai";
import { eq } from "drizzle-orm";
import type { RecipeErrorCode, RecipeRequest } from "@/domain/contracts/recipe";
import type { Food, FoodIndex } from "@/domain/food";
import { mealTarget } from "@/domain/meals";
import { RECIPE_SLOW_MS, once, recipeOutcomeMetric, type OpsCounts } from "@/domain/ops-metrics";
import { allowedFoods, isAllowed, type Equipment, type Restrictions } from "@/domain/preferences";
import { recipeBase } from "@/domain/recipe-base";
import { pickLibraryRecipe } from "@/domain/recipe-library";
import { RECIPE_TARGET_ACCEPT, recipeTarget } from "@/domain/recipe-options";
import { proteinReachOf } from "@/domain/serving-limits";
import type { AppEnv } from "@/lib/env";
import { languageModel, mockModel } from "../ai/model";
import { PROMPT_VERSION, type RecipePromptInput } from "../ai/prompts/recipe.v6";
import type { Db } from "../db/client-core";
import type { Log } from "../log";
import { recipeIngredients, recipes } from "../db/schema";
import { restrictionsOf, type Profile } from "../services/profile";
import {
  recipeLimits,
  recipeQuota,
  refundFailure,
  releaseUsage,
  reserveRecipes,
} from "../services/quota";
import { libraryCandidates, seenLibraryIds, storeLibraryCopy } from "./library";
import { mockRecipe } from "./mock-recipe";
import { callRecipeModel } from "./model-call";
import { proteinPerServing, recipeCacheKey, shortId } from "./recipe-rules";

/** The requester: always an account with the welcome form completed. */
export interface Actor {
  userId: string;
  /** The visitor's IP (cf-connecting-ip), only to split the shared demo account's quota. */
  ip?: string | null;
  profile: Pick<
    Profile,
    | "dailyTargetG"
    | "meals"
    | "preWorkoutMeal"
    | "postWorkoutMeal"
    | "diet"
    | "allergies"
    | "equipment"
    | "likedFoods"
  >;
}

/** Recipe origin: the model, the cache (same request) or the library (another one, rescaled). */
export type RecipeSource = "model" | "cache" | "library";

export type GenerateFailure = { ok: false; code: RecipeErrorCode; status: number };
export type GenerateResult =
  { ok: true; id: string; cached: boolean; source: RecipeSource } | GenerateFailure;

export interface GenerateDeps {
  db: Db;
  env: AppEnv;
  foods: readonly Food[];
  foodIndex: FoodIndex;
  foodDataVersion: number;
  /** Rate limiting per key (RECIPE_LIMITER binding) */
  rateLimit: (key: string) => Promise<boolean>;
  /** Model to use (tests inject a mock) */
  model?: (prompt: { chosen: readonly Food[]; pantry: readonly Food[] }) => LanguageModel;
  /** Look in the library before the model (on by default; the model tests turn it off). */
  library?: boolean;
  now?: () => number;
  /** To vary the base when the user picks no foods (tests pin it). */
  random?: () => number;
  log?: Log;
  /** Ops counters (outcome, retries, slow responses); none by default. */
  count?: (metrics: OpsCounts) => void;
}

/** A validated, resolved request: the base, the allowed pantry, the prompt context. */
export interface PreparedRecipe {
  /** The request with the full base (what goes to the model and the cache). */
  request: RecipeRequest;
  /** `mealTargetG` here is what the recipe aims for (`recipeTarget`). */
  context: RecipePromptInput["context"];
  /** The meal's whole target, stored with the recipe (its page shows how much of it is covered). */
  mealTargetG: number;
  chosen: Food[];
  pantry: Food[];
  /** Only what the user picked (a library recipe must include all of it). */
  pickedIds: string[];
  restrictions: Restrictions;
  equipment: readonly Equipment[];
  cacheKey: string;
}

const fail = (code: RecipeErrorCode, status: number): GenerateFailure => ({
  ok: false,
  code,
  status,
});

/**
 * Recipe pipeline: validation (the user's meal, allowed foods) → base completed by the app → rate
 * limiting → cache → library → quotas → model (one retry with the error described) → protein
 * computed by the app → D1. Counts the outcome of each request (`recipes.ok.*` or
 * `recipes.error.<code>`).
 */
export async function generateRecipe(
  input: RecipeRequest,
  actor: Actor,
  deps: GenerateDeps,
): Promise<GenerateResult> {
  const count = deps.count ?? (() => {});
  const result = await pipeline(input, actor, deps, count);
  count(once(recipeOutcomeMetric(result)));
  return result;
}

async function pipeline(
  input: RecipeRequest,
  actor: Actor,
  deps: GenerateDeps,
  count: (metrics: OpsCounts) => void,
): Promise<GenerateResult> {
  const now = deps.now ?? Date.now;
  const prepared = await prepareRecipe(input, actor, deps);
  if (!prepared.ok) return prepared;

  const quota = await actorQuota(actor, deps.env, now());
  const personKey = quota.key;
  if (!(await deps.rateLimit(personKey))) return fail("rate_limited", 429);

  const ready = await fromCacheOrLibrary(prepared.value, actor, deps);
  if (ready) return ready;

  // The model could never get there: say so before spending anything
  const { chosen, context } = prepared.value;
  if (
    context.customTarget &&
    proteinReachOf(chosen) < context.mealTargetG * (1 - RECIPE_TARGET_ACCEPT)
  )
    return fail("target_unreachable", 400);

  // Quotas: global and per user, reserved atomically (past the global one, only cache and library)
  const blocked = await reserveRecipes(deps.db, personKey, 1, recipeLimits(deps.env, quota), now());
  if (blocked?.code === "service_unavailable") return fail("service_unavailable", 503);
  if (blocked) return fail("quota_exceeded", 429);

  return fromModel(prepared.value, personKey, deps, count);
}

export function actorQuota(actor: Actor, env: AppEnv, now: number) {
  return recipeQuota(env, actor.userId, actor.ip ?? null, now);
}

/**
 * Validates the request and resolves the base. `base`: the base already chosen by the full day (the
 * user picked nothing; the library doesn't require it, the model uses it).
 */
export async function prepareRecipe(
  input: RecipeRequest,
  actor: Actor,
  deps: GenerateDeps,
  base?: readonly Food[],
): Promise<{ ok: true; value: PreparedRecipe } | GenerateFailure> {
  const { profile } = actor;
  if (!profile.meals.includes(input.meal)) return fail("invalid_request", 400);

  // Foods: all must exist and fit the restrictions; the pantry is always added as optional
  const restrictions = restrictionsOf(profile);
  const picked = input.foodIds.flatMap((id) => deps.foodIndex.get(id) ?? []);
  if (picked.length !== input.foodIds.length || picked.some((f) => f.role === "pantry"))
    return fail("unknown_food", 400);
  if (picked.some((f) => !isAllowed(f, restrictions))) return fail("restricted_food", 400);
  // Equipment: the one chosen for this recipe or the profile's; empty = "Sem cozinhar" (only foods
  // eaten without preparation)
  const equipment = input.equipment ?? profile.equipment;
  const noCooking = equipment.length === 0;
  if (noCooking && picked.some((f) => f.ease === 3)) return fail("needs_cooking", 400);
  // Protein per serving: the user's choice or the meal target (from the profile)
  const customTarget = input.targetProteinG !== undefined;
  const mealTargetG =
    input.targetProteinG ??
    mealTarget(profile.dailyTargetG, profile.meals, input.meal, profile.postWorkoutMeal);
  // What one serving can realistically give; a higher meal target is only covered in part
  const targetG = recipeTarget(mealTargetG);
  const chosen =
    base && base.length > 0
      ? [...base]
      : recipeBase({
          meal: input.meal,
          chosen: picked,
          foods: allowedFoods(deps.foods, restrictions).filter((f) => f.role !== "pantry"),
          preferred: new Set(profile.likedFoods),
          preWorkout: input.meal === profile.preWorkoutMeal,
          // With picked foods, the base is stable (so the cache works) and changes with the
          // variant; with nothing picked, each request brings a new combination
          seed:
            input.foodIds.length > 0
              ? input.variant - 1
              : Math.floor((deps.random ?? Math.random)() * 1_000_000),
          noCooking,
          canBoil: equipment.includes("stove") || equipment.includes("microwave"),
          targetG,
        });
  if (!chosen.some((f) => f.role === "protein")) return fail("invalid_request", 400);
  const request: RecipeRequest = { ...input, foodIds: chosen.map((f) => f.id) };
  const pantry = deps.foods.filter(
    (f) => f.role === "pantry" && !request.foodIds.includes(f.id) && isAllowed(f, restrictions),
  );
  const context = {
    mealTargetG: targetG,
    customTarget,
    postWorkout: request.meal === profile.postWorkoutMeal,
    preWorkout: request.meal === profile.preWorkoutMeal,
    equipment,
    equipmentChosen: input.equipment !== undefined,
    diet: profile.diet,
  };
  const cacheKey = await recipeCacheKey({
    ...request,
    ...context,
    mealTargetG,
    pantryIds: pantry.map((f) => f.id),
    promptVersion: PROMPT_VERSION,
    model: modelIdOf(deps.env),
    foodDataVersion: deps.foodDataVersion,
  });
  return {
    ok: true,
    value: {
      request,
      context,
      mealTargetG,
      chosen,
      pantry,
      pickedIds: input.foodIds,
      restrictions,
      equipment,
      cacheKey,
    },
  };
}

const modelIdOf = (env: AppEnv) => (env.AI_MODE === "mock" ? "mock" : env.AI_MODEL);

/**
 * At no cost: the same request already generated (cache) or a library recipe that suits the user,
 * rescaled to their servings and protein. `avoid`: protein sources to avoid (full day).
 */
export async function fromCacheOrLibrary(
  prepared: PreparedRecipe,
  actor: Actor,
  deps: GenerateDeps,
  avoid?: ReadonlySet<string>,
): Promise<(GenerateResult & { ok: true; proteinIds?: string[] }) | null> {
  const log = deps.log ?? (() => {});
  const { db } = deps;
  const [cached] = await db
    .select({ id: recipes.id })
    .from(recipes)
    .where(eq(recipes.cacheKey, prepared.cacheKey));
  if (cached) {
    log({ msg: "recipe_cache_hit" });
    return { ok: true, id: cached.id, cached: true, source: "cache" };
  }
  if (deps.library === false) return null;

  const { request, context } = prepared;
  const [candidates, seen] = await Promise.all([
    libraryCandidates(db, {
      locale: request.locale,
      meal: request.meal,
      foodDataVersion: deps.foodDataVersion,
      preWorkout: context.preWorkout,
      postWorkout: context.postWorkout,
      maxMinutes: request.maxMinutes,
    }),
    seenLibraryIds(db, actor.userId),
  ]);
  const pick = pickLibraryRecipe(
    candidates,
    {
      meal: request.meal,
      locale: request.locale,
      preWorkout: context.preWorkout,
      postWorkout: context.postWorkout,
      maxMinutes: request.maxMinutes,
      servings: request.servings,
      equipment: prepared.equipment,
      targetG: context.mealTargetG,
      restrictions: prepared.restrictions,
      chosenIds: prepared.pickedIds,
      liked: new Set(actor.profile.likedFoods),
      avoid,
      seen,
      foods: deps.foodIndex,
    },
    deps.random,
  );
  if (!pick) return null;
  const id = await storeLibraryCopy(db, {
    id: shortId(),
    cacheKey: prepared.cacheKey,
    pick,
    servings: request.servings,
    variant: request.variant,
    mealTargetG: prepared.mealTargetG,
    customTarget: context.customTarget ?? false,
    createdAt: (deps.now ?? Date.now)(),
  });
  if (!id) return null;
  log({ msg: "recipe_library_hit", candidates: candidates.length });
  const proteinIds = pick.ingredients
    .filter((i) => deps.foodIndex.get(i.foodId)?.role === "protein")
    .map((i) => i.foodId);
  return { ok: true, id, cached: true, source: "library", proteinIds };
}

/**
 * A new recipe from the model. The caller has already reserved one unit of both quotas; when no new
 * recipe comes out, the person's unit is given back here, up to a daily cap (the global one stays:
 * the model ran).
 */
export async function fromModel(
  prepared: PreparedRecipe,
  personKey: string,
  deps: GenerateDeps,
  count: (metrics: OpsCounts) => void,
): Promise<GenerateResult> {
  try {
    return await modelRecipe(prepared, personKey, deps, count);
  } catch (err) {
    await refundFailure(deps.db, personKey, (deps.now ?? Date.now)());
    throw err;
  }
}

async function modelRecipe(
  prepared: PreparedRecipe,
  personKey: string,
  deps: GenerateDeps,
  count: (metrics: OpsCounts) => void,
): Promise<GenerateResult> {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? (() => {});
  const { db, env } = deps;
  const { request, context, chosen, pantry, cacheKey } = prepared;
  const modelId = modelIdOf(env);

  const model =
    deps.model?.({ chosen, pantry }) ??
    languageModel(env, () =>
      mockModel(() => JSON.stringify(mockRecipe(request, chosen, pantry)), "mock"),
    );

  const { output, attempts, retrySkipped, inputTokens, outputTokens, latencyMs } =
    await callRecipeModel({
      model,
      prompt: { request, context, chosen, pantry },
      foods: deps.foodIndex,
      now,
      log,
    });
  const modelOps: OpsCounts = {};
  if (attempts > 1) modelOps["recipes.retry"] = 1;
  if (retrySkipped) modelOps["recipes.retry_skipped"] = 1;
  if (output && latencyMs > RECIPE_SLOW_MS) modelOps["recipes.slow"] = 1;
  count(modelOps);

  const refund = () => releaseUsage(db, personKey, 1, now());

  // Failed within the deadline: friendly error, the person's unit comes back (`refundFailure`)
  if (!output) {
    await refundFailure(db, personKey, now());
    log({ msg: "recipe_failed", model: modelId, latencyMs, inputTokens, outputTokens });
    return fail("generation_failed", 422);
  }

  const id = shortId();
  const perServing = proteinPerServing(output.ingredients, request.servings, deps.foodIndex);
  try {
    await db.batch([
      db.insert(recipes).values({
        id,
        cacheKey,
        locale: request.locale,
        title: output.title.trim(),
        summary: output.summary.trim(),
        meal: request.meal,
        postWorkout: context.postWorkout,
        preWorkout: context.preWorkout,
        servings: request.servings,
        variant: request.variant,
        prepMinutes: output.prepMinutes,
        steps: output.steps.map((s) => s.trim()),
        proteinPerServingG: perServing,
        mealTargetG: prepared.mealTargetG,
        customTarget: context.customTarget ?? false,
        equipment: [...context.equipment],
        model: modelId,
        promptVersion: PROMPT_VERSION,
        foodDataVersion: deps.foodDataVersion,
        inputTokens,
        outputTokens,
        createdAt: now(),
      }),
      ...output.ingredients.map((ingredient, position) =>
        db.insert(recipeIngredients).values({
          recipeId: id,
          position,
          foodId: ingredient.foodId,
          grams: ingredient.grams,
        }),
      ),
    ]);
  } catch (err) {
    // Two identical concurrent requests: the second uses the first one's recipe
    const [existing] = await db
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.cacheKey, cacheKey));
    if (!existing) throw err;
    await refund();
    return { ok: true, id: existing.id, cached: true, source: "cache" };
  }
  log({ msg: "recipe_generated", model: modelId, latencyMs, inputTokens, outputTokens });
  return { ok: true, id, cached: false, source: "model" };
}
