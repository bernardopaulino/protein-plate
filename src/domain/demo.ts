import type { PreferencesInput } from "./contracts/profile";
import { DEFAULT_COMBINATIONS } from "./meals";
import { DEFAULT_COOK_MINUTES, DEFAULT_DIET, DEFAULT_EQUIPMENT } from "./preferences";

/**
 * Demo accounts ("Ver a app sem conta"): each visit gets its own short-lived account, so a recruiter
 * or a curious visitor sees the real app without Google or Apple, and never someone else's changes.
 * They hold no personal or health data (a typed-in goal, no weight, no allergies); the cron deletes
 * them once their session is over.
 */
export const DEMO_USER_PREFIX = "demo-";
/** The shared account of the first version: never created again, the cron deletes it. */
export const LEGACY_DEMO_USER_ID = "demo";
/** A demo lasts two hours (then the visitor can simply start another one). */
export const DEMO_SESSION_MS = 2 * 60 * 60 * 1000;
export const DEMO_DAILY_TARGET_G = 150;
/** How many demos one visitor (IP) can open per day. */
export const DEMO_STARTS_PER_DAY = 20;
/** How much of the model's daily total all the demos together may use. */
export const DEMO_GLOBAL_SHARE = 0.25;

export function isDemoUser(userId: string): boolean {
  return userId.startsWith(DEMO_USER_PREFIX) || userId === LEGACY_DEMO_USER_ID;
}

/** A demo account's id and email from a random suffix (the `.invalid` domain never receives mail). */
export function demoIdentity(suffix: string): { id: string; email: string } {
  const id = `${DEMO_USER_PREFIX}${suffix}`;
  return { id, email: `${id}@demo.invalid` };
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
