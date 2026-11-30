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
import type { MaxMinutes } from "@/domain/recipe-options";
import type { Db } from "../db/client-core";
import { profiles } from "../db/schema";

/*
 * O perfil da pessoa: a meta, as refeições e as preferências, o consentimento e o interruptor das
 * calorias. O dia está em day.ts e o formulário que muda as preferências em preferences.ts.
 */

/** O perfil completo (meta, refeições e preferências). */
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
  /** Ver as calorias (só informação); muda-se no "Hoje", não no formulário. */
  showKcal: boolean;
  onboardedAt: number | null;
  healthConsentAt: number | null;
}

/** Perfil de uma conta acabada de criar (até concluir o formulário de boas-vindas). */
export const DEFAULT_PROFILE = {
  dailyTargetG: 140,
  intensity: "alta" as Intensity,
  meals: ["pequeno-almoco", "almoco", "lanche", "jantar"] as Meal[],
};

const COOK_MINUTES = new Set<number>([10, 20, 30, 45]);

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
    cookMinutes: (COOK_MINUTES.has(row.cookMinutes)
      ? row.cookMinutes
      : DEFAULT_COOK_MINUTES) as MaxMinutes,
    showKcal: row.showKcal,
    onboardedAt: row.onboardedAt ?? null,
    healthConsentAt: row.healthConsentAt ?? null,
  };
}

export async function loadProfile(db: Db, userId: string): Promise<Profile | null> {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  return row ? toProfile(row) : null;
}

/** Regista o consentimento (versão dos termos) no primeiro login, antes do formulário. */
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
 * "Mostrar calorias" no "Hoje". Só muda a preferência; devolve false se a pessoa ainda não tiver
 * perfil (a conta é criada no primeiro login, com o consentimento).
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

/** O perfil que vai para o browser (sem datas internas). */
export function toClientProfile(profile: Profile): ClientProfile {
  const { onboardedAt, healthConsentAt, showKcal: _showKcal, ...rest } = profile;
  return { ...rest, onboarded: onboardedAt !== null, healthConsent: healthConsentAt !== null };
}
