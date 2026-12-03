import { asc, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client-core";
import { recipeIngredients, recipes } from "../db/schema";

/** A recipe (immutable and ownerless) with its ingredients in order. */
export async function getRecipe(db: Db, id: string) {
  const [recipe] = await db.select().from(recipes).where(eq(recipes.id, id));
  if (!recipe) return null;
  const ingredients = await db
    .select({ foodId: recipeIngredients.foodId, grams: recipeIngredients.grams })
    .from(recipeIngredients)
    .where(eq(recipeIngredients.recipeId, id))
    .orderBy(asc(recipeIngredients.position));
  return { ...recipe, ingredients };
}

/** Several recipes (the full day), with their ingredients; missing ones are left out. */
export async function getRecipes(db: Db, ids: readonly string[]) {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(recipes)
    .where(inArray(recipes.id, [...ids]));
  const ingredients = await db
    .select({
      recipeId: recipeIngredients.recipeId,
      foodId: recipeIngredients.foodId,
      grams: recipeIngredients.grams,
    })
    .from(recipeIngredients)
    .where(inArray(recipeIngredients.recipeId, [...ids]))
    .orderBy(asc(recipeIngredients.recipeId), asc(recipeIngredients.position));
  return rows.map((recipe) => ({
    ...recipe,
    ingredients: ingredients
      .filter((i) => i.recipeId === recipe.id)
      .map(({ foodId, grams }) => ({ foodId, grams })),
  }));
}
