import type { RecipeRequest } from "@/domain/contracts/recipe";
import { isMeal, type Meal } from "@/domain/meals";
import type { Equipment } from "@/domain/preferences";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { RECIPE_TARGET, isMaxMinutes, type MaxMinutes } from "@/domain/recipe-options";

/*
 * The "Nova receita" form rules, without React: initial values (from the URL, from "Gerar outra"
 * or from "O meu dia"), the bounds of the chosen protein and the request body.
 */

/** The chosen protein: an integer, within bounds, in 1 g steps (the buttons step by 5). */
export function clampTarget(value: number): number {
  if (!Number.isFinite(value)) return RECIPE_TARGET.min;
  return Math.min(RECIPE_TARGET.max, Math.max(RECIPE_TARGET.min, Math.round(value)));
}

/** The meal's goal rounded to the buttons' step (the starting point for a custom protein). */
export function roundedMealTarget(mealTarget: number): number {
  return Math.round(mealTarget / RECIPE_TARGET.step) * RECIPE_TARGET.step;
}

/** What is typed in the field only counts when it is a number within bounds (otherwise, wait). */
export function typedTarget(text: string): number | null {
  if (text === "") return null;
  const value = Number(text);
  return value >= RECIPE_TARGET.min && value <= RECIPE_TARGET.max ? Math.round(value) : null;
}

/** The requested meal, if it is one of the person's; otherwise the first (or lunch). */
export function initialMealFor(requested: string | null, meals: readonly Meal[]): Meal {
  return requested && isMeal(requested) && meals.includes(requested)
    ? requested
    : (meals[0] ?? "almoco");
}

/** The requested foods: no duplicates, only allowed ones, at most RECIPE_MAX_CHOSEN. */
export function initialSelection(requested: readonly string[], allowed: ReadonlySet<string>) {
  return [...new Set(requested)].filter((id) => allowed.has(id)).slice(0, RECIPE_MAX_CHOSEN);
}

/** The requested time, if it is one of the options; otherwise the profile's. */
export function initialMinutesFor(requested: number | null, fallback: MaxMinutes): MaxMinutes {
  return isMaxMinutes(requested) ? requested : fallback;
}

/** Servings between 1 and 4. */
export function clampServings(value: number): number {
  return Math.min(4, Math.max(1, Math.round(value)));
}

export interface RecipeFormValues {
  meal: Meal;
  picking: boolean;
  selected: readonly string[];
  minutes: MaxMinutes;
  servings: number;
  locale: RecipeRequest["locale"];
  variant: number;
  customTarget: boolean;
  target: number;
  equipment: readonly Equipment[];
  equipmentChanged: boolean;
}

/**
 * The POST /api/v1/recipes body. Protein and equipment are only sent when the person changed them:
 * without them, the server uses the meal's goal and the profile. Without "escolher alimentos", the
 * app picks.
 */
export function recipeRequestBody(values: RecipeFormValues) {
  return {
    foodIds: values.picking ? [...values.selected] : [],
    meal: values.meal,
    maxMinutes: values.minutes,
    servings: values.servings,
    locale: values.locale,
    variant: Math.min(3, Math.max(1, Math.round(values.variant))),
    ...(values.customTarget ? { targetProteinG: values.target } : {}),
    ...(values.equipmentChanged ? { equipment: [...values.equipment] } : {}),
  };
}
