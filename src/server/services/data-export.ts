import { asc, eq } from "drizzle-orm";
import { user } from "../db/auth-schema";
import type { Db } from "../db/client-core";
import { dayLogs, profiles, recipeIngredients, savedRecipes } from "../db/schema";
import { loadDayState, loadMealRecipes } from "./day";
import { RECIPE_HISTORY_MAX, listRecentRecipes, listSavedRecipes } from "./user-recipes";

/* ------------------------------------------------------------ Data export */

const iso = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString() : null);

/** A stored snapshot back as data (it was written by the app; unreadable becomes empty). */
function parseItems(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return [];
  }
}

/** Everything the app stores about the user (GDPR: right of access and portability). */
export async function exportUserData(db: Db, userId: string) {
  const [account] = await db
    .select({ name: user.name, email: user.email, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, userId));
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  const { items } = await loadDayState(db, userId);
  const saved = await listSavedRecipes(db, userId);
  // A join, not a list of ids: D1 takes at most 100 parameters
  const ingredients = await db
    .select({
      recipeId: recipeIngredients.recipeId,
      foodId: recipeIngredients.foodId,
      grams: recipeIngredients.grams,
    })
    .from(savedRecipes)
    .innerJoin(recipeIngredients, eq(recipeIngredients.recipeId, savedRecipes.recipeId))
    .where(eq(savedRecipes.userId, userId));
  return {
    exportedAt: new Date().toISOString(),
    account: account
      ? { name: account.name, email: account.email, createdAt: account.createdAt.toISOString() }
      : null,
    profile: row
      ? {
          dailyTargetG: row.dailyTargetG,
          intensity: row.intensity,
          weightKg: row.weightKg,
          manualTarget: row.manualTarget,
          meals: row.meals,
          preWorkoutMeal: row.preWorkoutMeal,
          postWorkoutMeal: row.postWorkoutMeal,
          diet: row.diet,
          allergies: row.allergies,
          likedFoods: row.likedFoods,
          equipment: row.equipment,
          cookMinutes: row.cookMinutes,
          showKcal: row.showKcal,
          locale: row.locale,
          consentVersion: row.consentVersion,
          consentedAt: iso(row.consentedAt),
          healthConsentAt: iso(row.healthConsentAt),
          onboardedAt: iso(row.onboardedAt),
        }
      : null,
    day: items.map(({ meal, foodId, portionId, count }) => ({ meal, foodId, portionId, count })),
    recentRecipes: (await listRecentRecipes(db, userId, RECIPE_HISTORY_MAX)).map((r) => ({
      id: r.id,
      title: r.title,
      createdAt: new Date(r.createdAt).toISOString(),
    })),
    // "Comi isto hoje": each marked date with the day as it was
    dayLogs: (
      await db.select().from(dayLogs).where(eq(dayLogs.userId, userId)).orderBy(asc(dayLogs.date))
    ).map((log) => ({
      date: log.date,
      proteinG: log.proteinG,
      targetG: log.targetG,
      items: parseItems(log.itemsJson),
    })),
    mealRecipes: Object.entries(await loadMealRecipes(db, userId)).map(([meal, r]) => ({
      meal,
      recipeId: r.id,
    })),
    savedRecipes: saved.map((r) => ({
      ...r,
      savedAt: new Date(r.savedAt).toISOString(),
      ingredients: ingredients
        .filter((i) => i.recipeId === r.id)
        .map(({ foodId, grams }) => ({ foodId, grams })),
    })),
  };
}
