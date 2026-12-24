"use server";

import { z } from "zod";
import { mealSchema } from "@/domain/contracts/common";
import type { Meal } from "@/domain/meals";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { findPortion, type Localized } from "@/domain/food";
import { allowedFoods } from "@/domain/preferences";
import { recipeTopUp } from "@/domain/suggestions";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { applyRecipeToDay, applyRecipesToDay } from "../services/day";
import { getRecipe } from "../recipes/queries";
import { loadProfile, restrictionsOf, type Profile } from "../services/profile";
import { recipeStateFor, setRecipeFavorite, setRecipeSaved } from "../services/user-recipes";
import { countedAction, invalid, unauthorized, type Result } from "./shared";

// Server Actions: the user ID always comes from the session; everything from the client goes
// through Zod. All of them go through `countedAction` (ops counters: rejections and exceptions).

// The user's recipes: saving, favorites, history and using them in the day.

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
      favorite: boolean;
      /** The user's meals (empty until the form is completed) for "Usar no meu dia". */
      meals: Meal[];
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
    const [state, profile, recipe] = await Promise.all([
      recipeStateFor(db, session.user.id, parsed.data.recipeId),
      loadProfile(db, session.user.id),
      getRecipe(db, parsed.data.recipeId),
    ]);
    const ready = profile?.onboardedAt ? profile : null;
    return {
      ok: true,
      data: {
        signedIn: true,
        ...state,
        meals: ready?.meals ?? [],
        topUp: ready ? topUpFor(recipe, ready) : null,
      },
    };
  },
);

export const setRecipeFavoriteAction = countedAction(
  async (input: unknown): Promise<Result<{ saved: boolean; favorite: boolean }>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, favorite: z.boolean() })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    return {
      ok: true,
      data: await setRecipeFavorite(
        getDb(),
        session.user.id,
        parsed.data.recipeId,
        parsed.data.favorite,
      ),
    };
  },
);

/** "Usar no meu almoço": the meal's foods are replaced by the recipe's. */
export const applyRecipeToDayAction = countedAction(
  async (input: unknown): Promise<Result<null>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, meal: mealSchema })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    const result = await applyRecipeToDay(
      getDb(),
      session.user.id,
      parsed.data.recipeId,
      parsed.data.meal,
      FOOD_INDEX,
    );
    return result === "ok" ? { ok: true, data: null } : { ok: false, code: result };
  },
);

/** "Pôr o dia todo no meu dia": each meal gets one serving of its recipe. */
export const applyRecipeDayAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = z
    .object({
      recipes: z
        .array(z.object({ recipeId: recipeIdSchema, meal: mealSchema }).strict())
        .min(1)
        .max(6),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) return invalid;
  const result = await applyRecipesToDay(getDb(), session.user.id, parsed.data.recipes, FOOD_INDEX);
  return result === "ok" ? { ok: true, data: null } : { ok: false, code: result };
});
