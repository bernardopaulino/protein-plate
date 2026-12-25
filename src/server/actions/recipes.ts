"use server";

import { z } from "zod";
import { mealSchema } from "@/domain/contracts/common";
import { MEALS, type Meal } from "@/domain/meals";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { findPortion, type Localized } from "@/domain/food";
import { allowedFoods } from "@/domain/preferences";
import { recipeTopUp } from "@/domain/suggestions";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { getRecipe } from "../recipes/queries";
import {
  canEatRecipe,
  loadMealRecipeIds,
  putRecipeInMeal,
  removeMealRecipes,
} from "../services/meal-recipes";
import { loadProfile, restrictionsOf, type Profile } from "../services/profile";
import { isRecipeSaved, setRecipeSaved } from "../services/user-recipes";
import { countedAction, invalid, unauthorized, type Result } from "./shared";

// Server Actions: the user ID always comes from the session; everything from the client goes
// through Zod. All of them go through `countedAction` (ops counters: rejections and exceptions).

// The user's recipes: saving them and using them in a meal.

const recipeIdSchema = z.string().regex(/^[0-9a-zA-Z]{6,20}$/);

export const setRecipeSavedAction = countedAction(
  async (input: unknown): Promise<Result<boolean>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, saved: z.boolean() })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    const saved = await setRecipeSaved(
      getDb(),
      session.user.id,
      parsed.data.recipeId,
      parsed.data.saved,
    );
    return { ok: true, data: saved };
  },
);

export type RecipeState =
  | { signedIn: false }
  | {
      signedIn: true;
      saved: boolean;
      /** The user's meals (empty until the form is completed) for "Usar receita". */
      meals: Meal[];
      /** One of their meals already has this recipe: nothing left to use it for. */
      inUse: boolean;
      /** Nothing in it that their preferences leave out. */
      allowed: boolean;
      /** What to eat with the recipe when it stays below the meal's target. */
      topUp: RecipeTopUp | null;
    };

export interface RecipeTopUp {
  name: Localized;
  portion: Localized;
  count: number;
}

function topUpFor(
  recipe: Awaited<ReturnType<typeof getRecipe>>,
  profile: Profile,
): RecipeTopUp | null {
  if (!recipe || recipe.customTarget) return null;
  const pick = recipeTopUp({
    proteinG: recipe.proteinPerServingG,
    targetG: recipe.mealTargetG,
    meal: recipe.meal,
    recipeFoodIds: recipe.ingredients.map((i) => i.foodId),
    foods: allowedFoods(CATALOG, restrictionsOf(profile)),
    foodIndex: FOOD_INDEX,
  });
  const food = pick && FOOD_INDEX.get(pick.foodId);
  const portion = food && findPortion(food, pick.portionId);
  return portion ? { name: food.name, portion: portion.label, count: pick.count } : null;
}

/** A recipe's state for whoever is viewing it (the page is public and the same for everyone). */
export const recipeStateAction = countedAction(
  async (input: unknown): Promise<Result<RecipeState>> => {
    const parsed = z.object({ recipeId: recipeIdSchema }).strict().safeParse(input);
    if (!parsed.success) return invalid;
    const session = await getSession();
    if (!session) return { ok: true, data: { signedIn: false } };
    const db = getDb();
    const [saved, profile, recipe, used] = await Promise.all([
      isRecipeSaved(db, session.user.id, parsed.data.recipeId),
      loadProfile(db, session.user.id),
      getRecipe(db, parsed.data.recipeId),
      loadMealRecipeIds(db, session.user.id),
    ]);
    const ready = profile?.onboardedAt ? profile : null;
    return {
      ok: true,
      data: {
        signedIn: true,
        saved,
        meals: ready?.meals ?? [],
        inUse: used.some(
          (u) => u.recipeId === parsed.data.recipeId && (ready?.meals.includes(u.meal) ?? false),
        ),
        allowed: !ready || !recipe || canEatRecipe(recipe.ingredients, restrictionsOf(ready)),
        topUp: ready ? topUpFor(recipe, ready) : null,
      },
    };
  },
);

/** "Usar receita": it takes the place of the meal's foods (which stay, for "Voltar aos alimentos"). */
export const putRecipeInMealAction = countedAction(
  async (input: unknown): Promise<Result<null>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, meal: mealSchema })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    const { recipeId, meal } = parsed.data;
    const result = await putRecipeInMeal(getDb(), session.user.id, recipeId, meal);
    return result === "ok" ? { ok: true, data: null } : { ok: false, code: result };
  },
);

/** "Voltar aos alimentos": the meals (one, or all with a new example day) show their foods again. */
export const removeMealRecipesAction = countedAction(
  async (input: unknown): Promise<Result<null>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ meals: z.array(mealSchema).min(1).max(MEALS.length) })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    await removeMealRecipes(getDb(), session.user.id, parsed.data.meals);
    return { ok: true, data: null };
  },
);
