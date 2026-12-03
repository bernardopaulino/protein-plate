import { and, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type { Ingredient } from "@/domain/recipe-fit";
import type { LibraryPick, LibraryRecipe } from "@/domain/recipe-library";
import type { Db } from "../db/client-core";
import { recipeIngredients, recipes, userRecipes } from "../db/schema";

/** How many original recipes are randomly drawn as candidates each time. */
export const LIBRARY_CANDIDATES = 200;

/**
 * Original recipes (not copies) that may serve the request, filtered in SQL by what is cheap
 * (language, meal, data version, workout context, time) and randomly drawn; `pickLibraryRecipe`
 * decides the rest (restrictions, equipment, picked foods, protein). Recipes older than 0006 (no
 * `pre_workout`) are left out.
 */
export async function libraryCandidates(
  db: Db,
  query: {
    locale: "pt" | "en";
    meal: LibraryRecipe["meal"];
    foodDataVersion: number;
    preWorkout: boolean;
    postWorkout: boolean;
    maxMinutes: number;
  },
): Promise<LibraryRecipe[]> {
  const ids = db
    .select({ id: recipes.id })
    .from(recipes)
    .where(
      and(
        eq(recipes.locale, query.locale),
        eq(recipes.meal, query.meal),
        eq(recipes.foodDataVersion, query.foodDataVersion),
        isNull(recipes.sourceRecipeId),
        eq(recipes.preWorkout, query.preWorkout),
        eq(recipes.postWorkout, query.postWorkout),
        lte(recipes.prepMinutes, query.maxMinutes),
      ),
    )
    .orderBy(sql`random()`)
    .limit(LIBRARY_CANDIDATES);
  const rows = await db
    .select({
      id: recipes.id,
      servings: recipes.servings,
      prepMinutes: recipes.prepMinutes,
      equipment: recipes.equipment,
      foodId: recipeIngredients.foodId,
      grams: recipeIngredients.grams,
    })
    .from(recipes)
    .innerJoin(recipeIngredients, eq(recipeIngredients.recipeId, recipes.id))
    .where(inArray(recipes.id, ids))
    .orderBy(recipes.id, recipeIngredients.position);

  const byId = new Map<string, LibraryRecipe & { ingredients: Ingredient[] }>();
  for (const row of rows) {
    let recipe = byId.get(row.id);
    if (!recipe) {
      recipe = {
        id: row.id,
        meal: query.meal,
        locale: query.locale,
        preWorkout: query.preWorkout,
        postWorkout: query.postWorkout,
        servings: row.servings,
        prepMinutes: row.prepMinutes,
        equipment: row.equipment ?? [],
        ingredients: [],
      };
      byId.set(row.id, recipe);
    }
    recipe.ingredients.push({ foodId: row.foodId, grams: row.grams });
  }
  return [...byId.values()];
}

/** The original recipes the user has already seen (the history stores the copies). */
export async function seenLibraryIds(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: sql<string>`coalesce(${recipes.sourceRecipeId}, ${recipes.id})` })
    .from(userRecipes)
    .innerJoin(recipes, eq(recipes.id, userRecipes.recipeId))
    .where(eq(userRecipes.userId, userId));
  return new Set(rows.map((r) => r.id));
}

/**
 * Stores the copy rescaled for the user: the original's text and steps, with the user's grams and
 * protein, no tokens (there was no model call). Returns the copy's id; if an identical request
 * already created it (same `cache_key`), returns that one.
 */
export async function storeLibraryCopy(
  db: Db,
  params: {
    id: string;
    cacheKey: string;
    pick: LibraryPick;
    servings: number;
    variant: number;
    mealTargetG: number;
    customTarget: boolean;
    createdAt: number;
  },
): Promise<string | null> {
  const [source] = await db.select().from(recipes).where(eq(recipes.id, params.pick.recipe.id));
  if (!source) return null;
  try {
    await db.batch([
      db.insert(recipes).values({
        ...source,
        id: params.id,
        cacheKey: params.cacheKey,
        sourceRecipeId: source.id,
        servings: params.servings,
        variant: params.variant,
        proteinPerServingG: params.pick.proteinPerServingG,
        mealTargetG: params.mealTargetG,
        customTarget: params.customTarget,
        inputTokens: 0,
        outputTokens: 0,
        createdAt: params.createdAt,
      }),
      ...params.pick.ingredients.map((ingredient, position) =>
        db.insert(recipeIngredients).values({
          recipeId: params.id,
          position,
          foodId: ingredient.foodId,
          grams: ingredient.grams,
        }),
      ),
    ]);
    return params.id;
  } catch (err) {
    const [existing] = await db
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.cacheKey, params.cacheKey));
    if (existing) return existing.id;
    throw err;
  }
}
