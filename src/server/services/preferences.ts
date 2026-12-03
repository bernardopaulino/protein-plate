import type { PreferencesInput } from "@/domain/contracts/profile";
import { buildExampleDay } from "@/domain/example-day";
import type { Food, FoodIndex } from "@/domain/food";
import { dailyTarget } from "@/domain/goal";
import { normalizeTraining, sortMeals } from "@/domain/meals";
import {
  MIN_LIKED_PROTEINS,
  allowedFoods,
  cleanLikedFoods,
  proteinCount,
  type Restrictions,
} from "@/domain/preferences";
import type { Db } from "../db/client-core";
import { profiles } from "../db/schema";
import {
  itemsForProfile,
  loadDay,
  loadDayState,
  replaceItemsQueries,
  retryOnDayConflict,
  type StoredDay,
} from "./day";
import { loadProfile, restrictionsOf, type Profile } from "./profile";

/* O formulário de boas-vindas e "As minhas preferências": o perfil e o dia mudam juntos. */

/** O dia exemplo da pessoa: só alimentos permitidos, com os de que gosta primeiro. */
export function personalExampleDay(
  profile: Pick<
    Profile,
    | "dailyTargetG"
    | "meals"
    | "preWorkoutMeal"
    | "postWorkoutMeal"
    | "diet"
    | "allergies"
    | "likedFoods"
  >,
  catalog: readonly Food[],
  seed = 0,
) {
  return buildExampleDay({
    target: profile.dailyTargetG,
    meals: profile.meals,
    preWorkoutMeal: profile.preWorkoutMeal,
    postWorkoutMeal: profile.postWorkoutMeal,
    foods: allowedFoods(catalog, restrictionsOf(profile)),
    preferred: new Set(profile.likedFoods),
    seed,
  });
}

export type SavePreferencesResult =
  { ok: true; day: StoredDay } | { ok: false; code: "liked_foods" };

/**
 * Formulário de boas-vindas e "As minhas preferências". A meta calcula-se aqui a partir do peso
 * (ou é a manual). Na primeira vez, o dia passa a ser o exemplo da pessoa; depois, o dia mantém-se
 * sem os itens que deixaram de caber (e volta ao exemplo se ficar vazio).
 */
export async function savePreferences(
  db: Db,
  userId: string,
  input: PreferencesInput,
  catalog: readonly Food[],
  foods: FoodIndex,
  now = Date.now(),
): Promise<SavePreferencesResult> {
  const restrictions: Restrictions = { diet: input.diet, allergies: input.allergies };
  const likedFoods = cleanLikedFoods(input.likedFoods, foods, restrictions);
  if (proteinCount(likedFoods, foods) < MIN_LIKED_PROTEINS)
    return { ok: false, code: "liked_foods" };

  const meals = sortMeals(input.meals);
  const training = normalizeTraining(meals, input.preWorkoutMeal, input.postWorkoutMeal);
  const manual = input.manualTargetG !== null;
  const dailyTargetG =
    input.manualTargetG ??
    (input.weightKg !== null ? dailyTarget(input.weightKg, input.intensity) : null);
  // The schema already refuses a form with neither (preferencesInputSchema)
  if (dailyTargetG === null) throw new Error("preferences without a weight or a manual target");
  const weightKg = input.weightKg;
  const hasHealthData = weightKg !== null || input.allergies.length > 0;

  const previous = await loadProfile(db, userId);
  const values = {
    dailyTargetG,
    intensity: input.intensity,
    weightKg,
    manualTarget: manual,
    meals,
    preWorkoutMeal: training.preWorkoutMeal,
    postWorkoutMeal: training.postWorkoutMeal,
    diet: input.diet,
    allergies: [...input.allergies],
    likedFoods,
    equipment: [...input.equipment],
    cookMinutes: input.cookMinutes,
    healthConsentAt: hasHealthData ? (previous?.healthConsentAt ?? now) : null,
    onboardedAt: previous?.onboardedAt ?? now,
    updatedAt: now,
  };
  // O formulário não mexe nas calorias: ficam como estavam
  const profile: Profile = { ...values, showKcal: previous?.showKcal ?? false };

  // The profile and the day change in one write (again from the latest day if it changes in between)
  await retryOnDayConflict(async () => {
    const day = await loadDayState(db, userId);
    const kept = previous?.onboardedAt ? itemsForProfile(day.items, profile, foods) : [];
    const items = kept.length > 0 ? kept : personalExampleDay(profile, catalog);
    await db.batch([
      db
        .insert(profiles)
        .values({ userId, locale: "pt", ...values })
        .onConflictDoUpdate({ target: profiles.userId, set: values }),
      ...replaceItemsQueries(db, userId, day, items, now),
    ]);
  });
  return { ok: true, day: await loadDay(db, userId) };
}
