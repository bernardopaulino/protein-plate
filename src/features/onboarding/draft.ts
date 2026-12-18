import type { ClientProfile, PreferencesInput } from "@/domain/contracts/profile";
import type { Allergen, FoodIndex } from "@/domain/food";
import {
  DEFAULT_INTENSITY,
  dailyTarget,
  isPlausibleWeight,
  isValidManualTarget,
  weightNeedsConfirmation,
  type Intensity,
} from "@/domain/goal";
import { DEFAULT_COMBINATIONS, normalizeTraining, sortMeals, type Meal } from "@/domain/meals";
import {
  DEFAULT_COOK_MINUTES,
  DEFAULT_DIET,
  DEFAULT_EQUIPMENT,
  MIN_LIKED_PROTEINS,
  cleanLikedFoods,
  proteinCount,
  type Diet,
  type Equipment,
} from "@/domain/preferences";
import type { MaxMinutes } from "@/domain/recipe-options";

/** "As minhas preferências" (account): every step, ending with the summary. */
export const STEPS = ["goal", "meals", "restrictions", "foods", "kitchen", "summary"] as const;
export type Step = (typeof STEPS)[number];
/**
 * The welcome form: three steps, the last one saves. Liked foods start as "Como de tudo" and the
 * kitchen as the defaults; both can change later in "As minhas preferências".
 */
export const ONBOARDING_STEPS = ["goal", "meals", "restrictions"] as const satisfies Step[];

export function stepsFor(mode: "onboarding" | "edit"): readonly Step[] {
  return mode === "onboarding" ? ONBOARDING_STEPS : STEPS;
}

/** What the person is choosing (numbers stay as text while they type). */
export interface Draft {
  weightText: string;
  weightConfirmed: boolean;
  manual: boolean;
  manualText: string;
  intensity: Intensity;
  meals: Meal[];
  trains: boolean;
  preWorkoutMeal: Meal | null;
  postWorkoutMeal: Meal | null;
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
  cookMinutes: MaxMinutes;
  equipment: Equipment[];
  healthConsent: boolean;
}

export function parseNumber(text: string): number {
  const trimmed = text.replace(",", ".").trim();
  return trimmed === "" ? Number.NaN : Number(trimmed);
}

const formatWeight = (kg: number) => String(kg).replace(".", ",");

/** `everything`: the liked foods a new person starts with ("Como de tudo"). */
export function initialDraft(
  profile: ClientProfile | null,
  everything: readonly string[] = [],
): Draft {
  if (!profile?.onboarded) {
    return {
      weightText: profile?.weightKg ? formatWeight(profile.weightKg) : "",
      weightConfirmed: false,
      manual: false,
      manualText: "",
      intensity: DEFAULT_INTENSITY,
      meals: [...DEFAULT_COMBINATIONS[4]],
      trains: false,
      preWorkoutMeal: null,
      postWorkoutMeal: null,
      diet: DEFAULT_DIET,
      allergies: [],
      likedFoods: [...everything],
      cookMinutes: DEFAULT_COOK_MINUTES,
      equipment: [...DEFAULT_EQUIPMENT],
      healthConsent: false,
    };
  }
  return {
    weightText: profile.weightKg ? formatWeight(profile.weightKg) : "",
    weightConfirmed: true,
    manual: profile.manualTarget,
    manualText: profile.manualTarget ? String(profile.dailyTargetG) : "",
    intensity: profile.intensity,
    meals: [...profile.meals],
    trains: profile.preWorkoutMeal !== null || profile.postWorkoutMeal !== null,
    preWorkoutMeal: profile.preWorkoutMeal,
    postWorkoutMeal: profile.postWorkoutMeal,
    diet: profile.diet,
    allergies: [...profile.allergies],
    likedFoods: [...profile.likedFoods],
    cookMinutes: profile.cookMinutes,
    equipment: [...profile.equipment],
    healthConsent: profile.healthConsent,
  };
}

export interface GoalState {
  weight: number;
  weightOk: boolean;
  needsConfirm: boolean;
  manualOk: boolean;
  /** The goal, if the step is complete. */
  target: number | null;
}

export function goalState(d: Draft): GoalState {
  const weight = parseNumber(d.weightText);
  const weightOk = isPlausibleWeight(weight);
  const needsConfirm = weightOk && weightNeedsConfirmation(weight);
  const manualGrams = parseNumber(d.manualText);
  const manualOk = isValidManualTarget(manualGrams);
  const target = d.manual
    ? manualOk
      ? manualGrams
      : null
    : weightOk && (!needsConfirm || d.weightConfirmed)
      ? dailyTarget(weight, d.intensity)
      : null;
  return { weight, weightOk, needsConfirm, manualOk, target };
}

/** The meals around the workout, already consistent with the chosen meals. */
export function training(d: Draft) {
  if (!d.trains) return { preWorkoutMeal: null, postWorkoutMeal: null };
  return normalizeTraining(d.meals, d.preWorkoutMeal, d.postWorkoutMeal);
}

export function likedForDraft(d: Draft, foods: FoodIndex): string[] {
  return cleanLikedFoods(d.likedFoods, foods, { diet: d.diet, allergies: d.allergies });
}

/**
 * Health data never blocks the form: without consent the weight stays in the browser and only the
 * goal computed from it is saved. Allergies are different (they must be stored to keep the foods
 * out), so choosing one asks for consent right there.
 */
export function storesWeight(d: Draft): boolean {
  return d.healthConsent && !d.manual && goalState(d).weightOk;
}

export function allergiesNeedConsent(d: Draft): boolean {
  return d.allergies.length > 0 && !d.healthConsent;
}

export function stepIsValid(step: Step, d: Draft, foods: FoodIndex): boolean {
  switch (step) {
    case "goal":
      return goalState(d).target !== null;
    case "meals":
      return d.meals.length >= 2;
    case "restrictions":
      return !allergiesNeedConsent(d);
    case "foods":
      return proteinCount(likedForDraft(d, foods), foods) >= MIN_LIKED_PROTEINS;
    case "kitchen":
      return d.equipment.length > 0;
    case "summary":
      return !allergiesNeedConsent(d);
  }
}

/** The request for the server (savePreferencesAction). */
export function toInput(d: Draft, foods: FoodIndex): PreferencesInput {
  const goal = goalState(d);
  const meals = sortMeals(d.meals);
  const weight = storesWeight(d);
  return {
    weightKg: weight ? goal.weight : null,
    intensity: d.intensity,
    // Without the weight, the goal itself is what gets saved
    manualTargetG: weight ? null : goal.target,
    meals,
    ...training({ ...d, meals }),
    diet: d.diet,
    allergies: d.allergies,
    likedFoods: likedForDraft(d, foods),
    equipment: d.equipment,
    cookMinutes: d.cookMinutes,
    healthConsent: d.healthConsent,
  };
}
