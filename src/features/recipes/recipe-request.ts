import type { RecipeRequest } from "@/domain/contracts/recipe";
import { isMeal, type Meal } from "@/domain/meals";
import type { Equipment } from "@/domain/preferences";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { RECIPE_TARGET, isMaxMinutes, type MaxMinutes } from "@/domain/recipe-options";

/*
 * The generator's rules, without React: initial values (from the URL, from "Gerar outra" or from
 * "Hoje"), the bounds of the chosen protein and the request bodies.
 */

/** Choosing the whole day instead of a meal (also its value in the URL, `refeicao=dia`). */
export const WHOLE_DAY = "dia" as const;
export type RecipeChoice = Meal | typeof WHOLE_DAY;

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

/** The whole day or one of the person's meals; otherwise the first meal (or lunch). */
export function initialChoiceFor(requested: string | null, meals: readonly Meal[]): RecipeChoice {
  if (requested === WHOLE_DAY) return WHOLE_DAY;
  return isMeal(requested) && meals.includes(requested) ? requested : (meals[0] ?? "almoco");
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

/** What applies to one recipe and to the whole day. */
export interface SharedValues {
  minutes: MaxMinutes;
  servings: number;
  locale: RecipeRequest["locale"];
  equipment: readonly Equipment[];
  equipmentChanged: boolean;
}

export interface RecipeValues extends SharedValues {
  meal: Meal;
  /** The foods the person has; empty = the app picks. */
  selected: readonly string[];
  variant: number;
  customTarget: boolean;
  target: number;
}

/**
 * The POST /api/v1/recipes/day body. The equipment is only sent when the person changed it: without
 * it, the server uses the profile's.
 */
export function recipeDayRequestBody(values: SharedValues) {
  return {
    maxMinutes: values.minutes,
    servings: values.servings,
    locale: values.locale,
    ...(values.equipmentChanged ? { equipment: [...values.equipment] } : {}),
  };
}

/**
 * The POST /api/v1/recipes body. Like the equipment, the protein is only sent when the person
 * changed it: without it, the server uses the meal's goal.
 */
export function recipeRequestBody(values: RecipeValues) {
  return {
    ...recipeDayRequestBody(values),
    foodIds: [...values.selected],
    meal: values.meal,
    variant: Math.min(3, Math.max(1, Math.round(values.variant))),
    ...(values.customTarget ? { targetProteinG: values.target } : {}),
  };
}
