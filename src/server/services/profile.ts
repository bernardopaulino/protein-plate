import { eq } from "drizzle-orm";
import { CONSENT_VERSION, type ClientProfile } from "@/domain/contracts/profile";
import type { Allergen } from "@/domain/food";
import type { Intensity } from "@/domain/goal";
import { normalizeTraining, sortMeals, type Meal } from "@/domain/meals";
import {
  DEFAULT_COOK_MINUTES,
  DEFAULT_DIET,
  DEFAULT_EQUIPMENT,
  type Diet,
  type Equipment,
  type Restrictions,
} from "@/domain/preferences";
import { isMaxMinutes, type MaxMinutes } from "@/domain/recipe-options";
import type { Db } from "../db/client-core";
import { profiles } from "../db/schema";

/*
 * The user's profile: target, meals and preferences, consent and the calories toggle. The day lives
 * in day.ts and the form that changes the preferences in preferences.ts.
 */

/** The full profile (target, meals and preferences). */
export interface Profile {
  dailyTargetG: number;
  intensity: Intensity;
  weightKg: number | null;
  manualTarget: boolean;
  meals: Meal[];
  preWorkoutMeal: Meal | null;
  postWorkoutMeal: Meal | null;
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
  equipment: Equipment[];
  cookMinutes: MaxMinutes;
  /** Show calories (information only); changed on "Refeições", not in the form. */
  showKcal: boolean;
  onboardedAt: number | null;
  healthConsentAt: number | null;
}

/** Profile of a freshly created account (until the welcome form is completed). */
export const DEFAULT_PROFILE: Pick<Profile, "dailyTargetG" | "intensity" | "meals"> = {
  dailyTargetG: 140,
  intensity: "alta",
  meals: ["pequeno-almoco", "almoco", "lanche", "jantar"],
};

export function restrictionsOf(profile: Pick<Profile, "diet" | "allergies">): Restrictions {
  return { diet: profile.diet, allergies: profile.allergies };
}

type ProfileRow = typeof profiles.$inferSelect;

export function toProfile(row: ProfileRow): Profile {
  const meals = sortMeals(row.meals);
  const training = normalizeTraining(meals, row.preWorkoutMeal, row.postWorkoutMeal);
  return {
    dailyTargetG: row.dailyTargetG,
    intensity: row.intensity,
    weightKg: row.weightKg ?? null,
    manualTarget: row.manualTarget,
    meals,
    ...training,
    diet: row.diet,
    allergies: row.allergies,
    likedFoods: row.likedFoods,
    equipment: row.equipment,
    cookMinutes: isMaxMinutes(row.cookMinutes) ? row.cookMinutes : DEFAULT_COOK_MINUTES,
    showKcal: row.showKcal,
    onboardedAt: row.onboardedAt ?? null,
    healthConsentAt: row.healthConsentAt ?? null,
  };
}

export async function loadProfile(db: Db, userId: string): Promise<Profile | null> {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  return row ? toProfile(row) : null;
}

/** Records consent (terms version) on the first sign-in, before the form. */
export async function recordConsent(db: Db, userId: string, now = Date.now()) {
  await db
    .insert(profiles)
    .values({
      userId,
      ...DEFAULT_PROFILE,
      diet: DEFAULT_DIET,
      equipment: [...DEFAULT_EQUIPMENT],
      cookMinutes: DEFAULT_COOK_MINUTES,
      consentVersion: CONSENT_VERSION,
      consentedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: { consentVersion: CONSENT_VERSION, consentedAt: now },
    });
}

/**
 * "Calorias" in the options of "Refeições". Only changes the preference; returns false if the user has no
 * profile yet (it is created on the first sign-in, along with consent).
 */
export async function setShowKcal(
  db: Db,
  userId: string,
  show: boolean,
  now = Date.now(),
): Promise<boolean> {
  const updated = await db
    .update(profiles)
    .set({ showKcal: show, updatedAt: now })
    .where(eq(profiles.userId, userId))
    .returning({ userId: profiles.userId });
  return updated.length > 0;
}

/** The profile sent to the browser (without internal dates). */
export function toClientProfile(profile: Profile): ClientProfile {
  const { onboardedAt, healthConsentAt, showKcal: _showKcal, ...rest } = profile;
  return { ...rest, onboarded: onboardedAt !== null, healthConsent: healthConsentAt !== null };
}
