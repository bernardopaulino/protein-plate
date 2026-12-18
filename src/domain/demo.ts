import type { PreferencesInput } from "./contracts/profile";
import { DEFAULT_COMBINATIONS } from "./meals";
import { DEFAULT_COOK_MINUTES, DEFAULT_DIET, DEFAULT_EQUIPMENT } from "./preferences";

/**
 * The shared demo account ("Ver a app sem conta"): a fixed user every visitor signs into, so a
 * recruiter or a curious visitor sees the real app without Google or Apple. It holds no personal
 * or health data (a typed-in goal, no weight, no allergies) and the cron puts it back every hour.
 */
export const DEMO_USER_ID = "demo";
export const DEMO_EMAIL = "demo@protein-plate.app";
/** A demo session lasts two hours (then the visitor can simply start another one). */
export const DEMO_SESSION_MS = 2 * 60 * 60 * 1000;
export const DEMO_DAILY_TARGET_G = 150;

export function isDemoUser(userId: string): boolean {
  return userId === DEMO_USER_ID;
}

/** The demo's welcome form, as a person who eats everything would fill it in. */
export function demoPreferences(likedFoods: readonly string[]): PreferencesInput {
  return {
    weightKg: null,
    intensity: "alta",
    manualTargetG: DEMO_DAILY_TARGET_G,
    meals: [...DEFAULT_COMBINATIONS[4]],
    preWorkoutMeal: null,
    // The default four meals include the afternoon snack: it becomes the post-workout one
    postWorkoutMeal: "lanche",
    diet: DEFAULT_DIET,
    allergies: [],
    likedFoods: [...likedFoods],
    equipment: [...DEFAULT_EQUIPMENT],
    cookMinutes: DEFAULT_COOK_MINUTES,
    healthConsent: false,
  };
}
