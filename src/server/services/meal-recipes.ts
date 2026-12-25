import { and, asc, eq, inArray } from "drizzle-orm";
import { union } from "drizzle-orm/sqlite-core";
import { FOOD_INDEX } from "@/content/catalog";
import { recipePlate } from "@/content/food-images";
import { kcalPerServingOf } from "@/domain/calories";
import type { MealRecipe, RecipeCard } from "@/domain/contracts/recipe";
import type { Meal } from "@/domain/meals";
import { isAllowed, type Restrictions } from "@/domain/preferences";
import type { Db } from "../db/client-core";
import { mealRecipes, recipeIngredients, recipes, savedRecipes, userRecipes } from "../db/schema";
import { loadProfile, restrictionsOf, type Profile } from "./profile";
import { recordRecipeHistory } from "./user-recipes";

/*
 * The recipe of each meal. It sits on top of the meal's foods without touching them, so "Voltar aos
 * alimentos" only removes the link; changing the foods removes it too (replaceItemsQueries).
 */

type Ingredients = readonly { foodId: string; grams: number }[];

/** Every ingredient is something the person can eat (one no longer in the catalog can't be checked). */
export function canEatRecipe(ingredients: Ingredients, restrictions: Restrictions): boolean {
  return ingredients.every(({ foodId }) => {
    const food = FOOD_INDEX.get(foodId);
    return food !== undefined && isAllowed(food, restrictions);
  });
}

/** Links a recipe just generated for this person (already checked against the profile) to its meal. */
export async function setMealRecipe(
  db: Db,
  userId: string,
  meal: Meal,
  recipeId: string,
  now = Date.now(),
): Promise<void> {
  await db
    .insert(mealRecipes)
    .values({ userId, meal, recipeId, usedAt: now })
    .onConflictDoUpdate({
      target: [mealRecipes.userId, mealRecipes.meal],
      set: { recipeId, usedAt: now },
    });
}

export type PutRecipeResult = "ok" | "no_profile" | "not_found" | "not_allowed";

/**
 * "Usar receita" on a recipe's page: any recipe (from the list or a shared link) goes into one of
 * the person's meals and into their recipes. Refused when it has something they can't eat.
 */
export async function putRecipeInMeal(
  db: Db,
  userId: string,
  recipeId: string,
  meal: Meal,
  now = Date.now(),
): Promise<PutRecipeResult> {
  const [profile, ingredients] = await Promise.all([
    loadProfile(db, userId),
    db
      .select({ foodId: recipeIngredients.foodId, grams: recipeIngredients.grams })
      .from(recipeIngredients)
      .where(eq(recipeIngredients.recipeId, recipeId)),
  ]);
  if (!profile?.onboardedAt) return "no_profile";
  if (ingredients.length === 0) return "not_found";
  if (!profile.meals.includes(meal) || !canEatRecipe(ingredients, restrictionsOf(profile)))
    return "not_allowed";
  await setMealRecipe(db, userId, meal, recipeId, now);
  await recordRecipeHistory(db, userId, recipeId, now);
  return "ok";
}

/** "Voltar aos alimentos": the meals show their foods again; the recipes stay in the person's list. */
export async function removeMealRecipes(
  db: Db,
  userId: string,
  meals: readonly Meal[],
): Promise<void> {
  await db
    .delete(mealRecipes)
    .where(and(eq(mealRecipes.userId, userId), inArray(mealRecipes.meal, [...meals])));
}

/** Which recipe each meal has. */
export async function loadMealRecipeIds(db: Db, userId: string) {
  return db
    .select({ meal: mealRecipes.meal, recipeId: mealRecipes.recipeId })
    .from(mealRecipes)
    .where(eq(mealRecipes.userId, userId));
}

export interface RecipeBook {
  /** The recipe of each meal that has one. */
  meals: Partial<Record<Meal, MealRecipe>>;
  /** Generated, used and saved recipes in one list, the latest first. */
  recipes: RecipeCard[];
}

/**
 * The person's recipes for the "Refeições" screen, in one round trip. A recipe linked to a meal
 * they no longer have, or with something they can no longer eat, doesn't show in the meal.
 */
export async function loadRecipeBook(
  db: Db,
  userId: string,
  profile: Pick<Profile, "meals" | "diet" | "allergies">,
): Promise<RecipeBook> {
  const mine = () =>
    union(
      db
        .select({ id: userRecipes.recipeId })
        .from(userRecipes)
        .where(eq(userRecipes.userId, userId)),
      db
        .select({ id: savedRecipes.recipeId })
        .from(savedRecipes)
        .where(eq(savedRecipes.userId, userId)),
      db
        .select({ id: mealRecipes.recipeId })
        .from(mealRecipes)
        .where(eq(mealRecipes.userId, userId)),
    );
  const [rows, ingredientRows, links] = await db.batch([
    db
      .select({
        id: recipes.id,
        title: recipes.title,
        meal: recipes.meal,
        prepMinutes: recipes.prepMinutes,
        proteinPerServingG: recipes.proteinPerServingG,
        mealTargetG: recipes.mealTargetG,
        customTarget: recipes.customTarget,
        servings: recipes.servings,
        variant: recipes.variant,
        equipment: recipes.equipment,
        createdAt: userRecipes.createdAt,
        savedAt: savedRecipes.savedAt,
      })
      .from(recipes)
      .leftJoin(
        userRecipes,
        and(eq(userRecipes.recipeId, recipes.id), eq(userRecipes.userId, userId)),
      )
      .leftJoin(
        savedRecipes,
        and(eq(savedRecipes.recipeId, recipes.id), eq(savedRecipes.userId, userId)),
      )
      .where(inArray(recipes.id, mine())),
    db
      .select({
        recipeId: recipeIngredients.recipeId,
        foodId: recipeIngredients.foodId,
        grams: recipeIngredients.grams,
      })
      .from(recipeIngredients)
      .where(inArray(recipeIngredients.recipeId, mine()))
      .orderBy(asc(recipeIngredients.recipeId), asc(recipeIngredients.position)),
    db
      .select({ meal: mealRecipes.meal, recipeId: mealRecipes.recipeId })
      .from(mealRecipes)
      .where(eq(mealRecipes.userId, userId)),
  ]);

  const ingredients = new Map<string, { foodId: string; grams: number }[]>();
  for (const { recipeId, foodId, grams } of ingredientRows) {
    const list = ingredients.get(recipeId) ?? [];
    list.push({ foodId, grams });
    ingredients.set(recipeId, list);
  }
  const book = rows
    .map((row) => ({ ...row, ingredients: ingredients.get(row.id) ?? [] }))
    .map((row) => ({ ...row, image: recipePlate(row.ingredients) }));

  const restrictions = restrictionsOf(profile);
  const byId = new Map(book.map((r) => [r.id, r]));
  const meals: Partial<Record<Meal, MealRecipe>> = {};
  for (const { meal, recipeId } of links) {
    const recipe = byId.get(recipeId);
    if (!recipe || !profile.meals.includes(meal) || !canEatRecipe(recipe.ingredients, restrictions))
      continue;
    meals[meal] = {
      id: recipe.id,
      title: recipe.title,
      meal: recipe.meal,
      prepMinutes: recipe.prepMinutes,
      proteinPerServingG: recipe.proteinPerServingG,
      image: recipe.image,
      kcal: kcalPerServingOf(recipe.ingredients, recipe.servings, FOOD_INDEX),
      servings: recipe.servings,
      variant: recipe.variant,
      customTargetG: recipe.customTarget ? recipe.mealTargetG : null,
      equipment: recipe.equipment,
    };
  }
  const latest = (r: { createdAt: number | null; savedAt: number | null }) =>
    Math.max(r.createdAt ?? 0, r.savedAt ?? 0);
  return {
    meals,
    recipes: book
      .filter((r) => latest(r) > 0)
      .sort((a, b) => latest(b) - latest(a))
      .map(({ id, title, meal, prepMinutes, proteinPerServingG, image, savedAt }) => ({
        id,
        title,
        meal,
        prepMinutes,
        proteinPerServingG,
        image,
        saved: savedAt !== null,
      })),
  };
}
