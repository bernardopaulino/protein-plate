import { asc, eq } from "drizzle-orm";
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
