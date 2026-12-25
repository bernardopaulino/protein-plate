import type { MealRecipe, RecipeDayRequest, RecipeRequest } from "@/domain/contracts/recipe";
import type { Meal } from "@/domain/meals";
import type { Equipment } from "@/domain/preferences";
import { MAX_MINUTES_OPTIONS, RECIPE_TARGET, type MaxMinutes } from "@/domain/recipe-options";

/*
 * What a recipe is asked with, without React: the options of "Ajustar", the bounds of the chosen
 * protein and the request bodies.
 */

/** "Ajustar": how this meal's recipe should be. The foods are the meal's own. */
export interface RecipeOptions {
  minutes: MaxMinutes;
  servings: number;
  equipment: Equipment[];
  /** Protein per serving chosen by the person; null = the meal's goal. */
  targetG: number | null;
}

/** What the preferences say about cooking. */
export interface CookingProfile {
  cookMinutes: MaxMinutes;
  equipment: Equipment[];
}

/**
 * Where the options start: the person's preferences or, when the meal already has a recipe, what it
 * was made with, so "Gerar outra" asks for one like it.
 */
export function initialOptions(profile: CookingProfile, recipe?: MealRecipe): RecipeOptions {
  const longer = recipe && recipe.prepMinutes > profile.cookMinutes ? recipe.prepMinutes : 0;
  return {
    minutes: (longer && MAX_MINUTES_OPTIONS.find((m) => m >= longer)) || profile.cookMinutes,
    servings: recipe?.servings ?? 1,
    equipment: recipe?.equipment ?? profile.equipment,
    targetG: recipe?.customTargetG ? clampTarget(recipe.customTargetG) : null,
  };
}

/** The chosen protein: an integer, within bounds, in 1 g steps (the buttons step by 5). */
export function clampTarget(value: number): number {
  if (!Number.isFinite(value)) return RECIPE_TARGET.min;
  return Math.min(RECIPE_TARGET.max, Math.max(RECIPE_TARGET.min, Math.round(value)));
}

/** The meal's goal rounded to the buttons' step (the starting point for a custom protein). */
export function roundedMealTarget(mealTarget: number): number {
  return clampTarget(Math.round(mealTarget / RECIPE_TARGET.step) * RECIPE_TARGET.step);
}

/** What is typed in the field only counts when it is a number within bounds (otherwise, wait). */
export function typedTarget(text: string): number | null {
  if (text === "") return null;
  const value = Number(text);
  return value >= RECIPE_TARGET.min && value <= RECIPE_TARGET.max ? Math.round(value) : null;
}

/** The same set of equipment, regardless of order. */
export function sameEquipment(a: readonly Equipment[], b: readonly Equipment[]): boolean {
  return a.length === b.length && a.every((e) => b.includes(e));
}

/** "Gerar outra" asks for the next of the 3 variants. */
export const nextVariant = (recipe?: Pick<MealRecipe, "variant">) =>
  recipe ? (recipe.variant % 3) + 1 : 1;

/**
 * The POST /api/v1/recipes body. The equipment and the protein are only sent when they differ from
 * the preferences and the meal's goal: without them, the server uses those.
 */
export function recipeRequestBody({
  meal,
  foodIds,
  variant,
  options,
  profile,
  locale,
}: {
  meal: Meal;
  foodIds: string[];
  variant: number;
  options: RecipeOptions;
  profile: CookingProfile;
  locale: RecipeRequest["locale"];
}): RecipeRequest {
  return {
    foodIds,
    meal,
    maxMinutes: options.minutes,
    servings: options.servings,
    locale,
    variant,
    ...(sameEquipment(options.equipment, profile.equipment)
      ? {}
      : { equipment: options.equipment }),
    ...(options.targetG === null ? {} : { targetProteinG: options.targetG }),
  };
}

/** The POST /api/v1/recipes/day body: one serving of each, cooked as the preferences say. */
export function recipeDayRequestBody(
  meals: Meal[],
  profile: CookingProfile,
  locale: RecipeDayRequest["locale"],
): RecipeDayRequest {
  return { meals, maxMinutes: profile.cookMinutes, servings: 1, locale };
}
