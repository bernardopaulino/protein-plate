/**
 * Dependency-free recipe constants (the client form uses them without pulling in Zod).
 * The schemas live in contracts/recipe.ts.
 */

import { isOneOf } from "./one-of";

export const MAX_MINUTES_OPTIONS = [10, 20, 30, 45] as const;
export type MaxMinutes = (typeof MAX_MINUTES_OPTIONS)[number];

export const isMaxMinutes = (value: unknown): value is MaxMinutes =>
  isOneOf(MAX_MINUTES_OPTIONS, value);

/**
 * Protein per serving chosen by the person (instead of the meal target), in grams. Above 70 g
 * the amounts stop being realistic (`serving-limits.ts`), so no recipe aims higher.
 */
export const RECIPE_TARGET = { min: 10, max: 70, step: 5 } as const;

/** The v1 API still accepts what older open pages could ask for; the recipe aims for 70 g. */
export const RECIPE_TARGET_REQUEST_MAX = 100;

/** What a recipe aims for: the meal target, up to what one serving can realistically give. */
export const recipeTarget = (mealTargetG: number) => Math.min(mealTargetG, RECIPE_TARGET.max);

/**
 * The app adjusts the recipe amounts so protein per serving lands within this margin of the
 * request (the AI doesn't get numbers right; protein is always computed by the app).
 */
export const RECIPE_TARGET_TOLERANCE = 0.1;

/**
 * With a protein chosen by the person, the recipe is only accepted if, after the adjustment, it
 * lands within this margin (otherwise, a new attempt with the error described).
 */
export const RECIPE_TARGET_ACCEPT = 0.2;

export const RECIPE_ERROR_CODES = [
  "invalid_request",
  "unknown_food",
  "restricted_food",
  /** "Sem cozinhar" with foods that need heat (ease 3). */
  "needs_cooking",
  /** The chosen foods can't give the protein the person asked for. */
  "target_unreachable",
  "unauthorized",
  "onboarding_required",
  "rate_limited",
  "quota_exceeded",
  "generation_failed",
  "service_unavailable",
] as const;
export type RecipeErrorCode = (typeof RECIPE_ERROR_CODES)[number];
