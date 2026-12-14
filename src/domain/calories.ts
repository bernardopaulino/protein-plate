import { findPortion, type Food, type FoodIndex } from "./food";
import type { Meal } from "./meals";
import type { PlanItem } from "./protein";
import type { Ingredient } from "./recipe-fit";

/*
 * Calories: information only, to give the person a rough idea. There is never a target, limit or
 * minimum. Computed by the app from content/foods, like protein (never by the AI), with exact
 * values; rounded only for display, because they are estimates.
 */

type ItemRef = Pick<PlanItem, "foodId" | "portionId" | "count">;

/** kcal = grams × kcal_per_100g / 100 (exact). */
export function kcalForGrams(grams: number, kcalPer100g: number): number {
  return (grams * kcalPer100g) / 100;
}

/** Calories in `count` portions of a food (exact). */
export function portionKcal(food: Food, portionId: string, count = 1): number {
  const portion = findPortion(food, portionId);
  if (!portion) throw new Error(`Porção desconhecida: ${portionId}`);
  return kcalForGrams(portion.grams * count, food.kcalPer100g);
}

/** Calories of a day item (0 if the food or the portion is no longer in the catalog). */
export function itemKcal(item: ItemRef, foods: FoodIndex): number {
  const food = foods.get(item.foodId);
  if (!food || !findPortion(food, item.portionId)) return 0;
  return portionKcal(food, item.portionId, item.count);
}

/** Exact total for the day (or for a list of items). */
export function totalKcal(items: readonly ItemRef[], foods: FoodIndex): number {
  return items.reduce((sum, item) => sum + itemKcal(item, foods), 0);
}

export function mealKcal(items: readonly PlanItem[], meal: Meal, foods: FoodIndex): number {
  return totalKcal(
    items.filter((i) => i.meal === meal),
    foods,
  );
}

/** Calories per serving of a recipe (ingredient grams are for all servings). */
export function kcalPerServingOf(
  ingredients: readonly Ingredient[],
  servings: number,
  foods: FoodIndex,
): number {
  const total = ingredients.reduce((sum, i) => {
    const food = foods.get(i.foodId);
    return sum + (food ? kcalForGrams(i.grams, food.kcalPer100g) : 0);
  }, 0);
  return total / servings;
}

/**
 * Grams of protein per 100 kcal: how much of a food's energy comes with protein. Helps people who
 * care about calories choose, without forbidding anything. null if the food has no calories.
 */
export function proteinPer100Kcal(
  food: Pick<Food, "proteinPer100g" | "kcalPer100g">,
): number | null {
  if (!(food.kcalPer100g > 0)) return null;
  return (food.proteinPer100g / food.kcalPer100g) * 100;
}

/** Display rounding: steps of 5 below 100 kcal, steps of 10 from there on. */
export function roundKcal(kcal: number): number {
  const step = kcal < 97.5 ? 5 : 10;
  return Math.round(kcal / step) * step;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** "1850" (pt-PT) or "1,850" (en-US), already rounded, without a unit. */
export function formatKcal(kcal: number, locale = "pt-PT"): string {
  let f = formatters.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    formatters.set(locale, f);
  }
  return f.format(roundKcal(kcal));
}
