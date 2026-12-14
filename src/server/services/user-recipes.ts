import { and, desc, eq, notInArray } from "drizzle-orm";
import type { Db } from "../db/client-core";
import { recipes, savedRecipes, userRecipes } from "../db/schema";

/* Each user's recipes: saved ones (and favorites) and the history of those they generated. */

/* ------------------------------------------------------------ Saved recipes */

export async function setRecipeSaved(
  db: Db,
  userId: string,
  recipeId: string,
  saved: boolean,
  now = Date.now(),
): Promise<boolean> {
  if (!saved) {
    await db
      .delete(savedRecipes)
      .where(and(eq(savedRecipes.userId, userId), eq(savedRecipes.recipeId, recipeId)));
    return false;
  }
  const [recipe] = await db
    .select({ id: recipes.id })
    .from(recipes)
    .where(eq(recipes.id, recipeId));
  if (!recipe) return false;
  await db.insert(savedRecipes).values({ userId, recipeId, savedAt: now }).onConflictDoNothing();
  return true;
}

export async function isRecipeSaved(db: Db, userId: string, recipeId: string): Promise<boolean> {
  const [row] = await db
    .select({ recipeId: savedRecipes.recipeId })
    .from(savedRecipes)
    .where(and(eq(savedRecipes.userId, userId), eq(savedRecipes.recipeId, recipeId)));
  return Boolean(row);
}

export async function listSavedRecipes(db: Db, userId: string) {
  return db
    .select({
      id: recipes.id,
      title: recipes.title,
      summary: recipes.summary,
      meal: recipes.meal,
      proteinPerServingG: recipes.proteinPerServingG,
      prepMinutes: recipes.prepMinutes,
      savedAt: savedRecipes.savedAt,
      favorite: savedRecipes.favorite,
    })
    .from(savedRecipes)
    .innerJoin(recipes, eq(recipes.id, savedRecipes.recipeId))
    .where(eq(savedRecipes.userId, userId))
    .orderBy(desc(savedRecipes.favorite), desc(savedRecipes.savedAt))
    .limit(100);
}

/** Favorite (the user's best-liked saved recipes). Marking as favorite also saves it. */
export async function setRecipeFavorite(
  db: Db,
  userId: string,
  recipeId: string,
  favorite: boolean,
  now = Date.now(),
): Promise<{ saved: boolean; favorite: boolean }> {
  const [recipe] = await db
    .select({ id: recipes.id })
    .from(recipes)
    .where(eq(recipes.id, recipeId));
  if (!recipe) return { saved: false, favorite: false };
  await db
    .insert(savedRecipes)
    .values({ userId, recipeId, savedAt: now, favorite })
    .onConflictDoUpdate({
      target: [savedRecipes.userId, savedRecipes.recipeId],
      set: { favorite },
    });
  return { saved: true, favorite };
}

export async function recipeStateFor(db: Db, userId: string, recipeId: string) {
  const [row] = await db
    .select({ favorite: savedRecipes.favorite })
    .from(savedRecipes)
    .where(and(eq(savedRecipes.userId, userId), eq(savedRecipes.recipeId, recipeId)));
  return { saved: Boolean(row), favorite: row?.favorite ?? false };
}

/* ------------------------------------------------------------ Recipe history */

/** How many recent recipes are kept in each user's history. */
export const RECIPE_HISTORY_MAX = 50;

/** Records a generated (or cache-served) recipe in the user's history. */
export async function recordRecipeHistory(
  db: Db,
  userId: string,
  recipeId: string,
  now = Date.now(),
): Promise<void> {
  await db
    .insert(userRecipes)
    .values({ userId, recipeId, createdAt: now })
    .onConflictDoUpdate({
      target: [userRecipes.userId, userRecipes.recipeId],
      set: { createdAt: now },
    });
  const keep = db
    .select({ id: userRecipes.recipeId })
    .from(userRecipes)
    .where(eq(userRecipes.userId, userId))
    .orderBy(desc(userRecipes.createdAt))
    .limit(RECIPE_HISTORY_MAX);
  await db
    .delete(userRecipes)
    .where(and(eq(userRecipes.userId, userId), notInArray(userRecipes.recipeId, keep)));
}

export async function listRecentRecipes(db: Db, userId: string, limit = 12) {
  return db
    .select({
      id: recipes.id,
      title: recipes.title,
      summary: recipes.summary,
      meal: recipes.meal,
      proteinPerServingG: recipes.proteinPerServingG,
      prepMinutes: recipes.prepMinutes,
      createdAt: userRecipes.createdAt,
    })
    .from(userRecipes)
    .innerJoin(recipes, eq(recipes.id, userRecipes.recipeId))
    .where(eq(userRecipes.userId, userId))
    .orderBy(desc(userRecipes.createdAt))
    .limit(limit);
}
