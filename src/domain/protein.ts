import { findPortion, type Food, type FoodIndex } from "./food";
import type { Meal } from "./meals";

/** A food in the day: chosen portion × number of portions (steps of 0.5). */
export interface PlanItem {
  id: string;
  meal: Meal;
  foodId: string;
  portionId: string;
  count: number;
}

/** Portion limits per item (0.5 to 4, steps of 0.5). */
export const PORTION_COUNT = { min: 0.5, max: 4, step: 0.5 } as const;

export function isValidPortionCount(count: number): boolean {
  return (
    Number.isFinite(count) &&
    count >= PORTION_COUNT.min &&
    count <= PORTION_COUNT.max &&
    Number.isInteger(count / PORTION_COUNT.step)
  );
}

/** protein_g = grams × protein_per_100g / 100 (exact). */
export function proteinForGrams(grams: number, proteinPer100g: number): number {
  return (grams * proteinPer100g) / 100;
}

/** Protein in `count` portions of a food (exact). */
export function portionProtein(food: Food, portionId: string, count = 1): number {
  const portion = findPortion(food, portionId);
  if (!portion) throw new Error(`Porção desconhecida: ${portionId}`);
  return proteinForGrams(portion.grams * count, food.proteinPer100g);
}

/** Protein of a day item (0 if the food or the portion is no longer in the catalog). */
export function itemProtein(
  item: Pick<PlanItem, "foodId" | "portionId" | "count">,
  foods: FoodIndex,
): number {
  const food = foods.get(item.foodId);
  if (!food || !findPortion(food, item.portionId)) return 0;
  return portionProtein(food, item.portionId, item.count);
}

/** Exact total (the sum of the rounded parts may differ by 1 g; see the test). */
export function totalProtein(
  items: readonly Pick<PlanItem, "foodId" | "portionId" | "count">[],
  foods: FoodIndex,
): number {
  return items.reduce((sum, item) => sum + itemProtein(item, foods), 0);
}

export function mealProtein(items: readonly PlanItem[], meal: Meal, foods: FoodIndex): number {
  return totalProtein(
    items.filter((i) => i.meal === meal),
    foods,
  );
}

/** Display rounding: whole numbers from 10 g up, one decimal place below. */
export function roundForDisplay(grams: number): number {
  const oneDecimal = Math.round(grams * 10) / 10;
  return oneDecimal >= 10 ? Math.round(grams) : oneDecimal;
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(locale: string, decimals: 0 | 1): Intl.NumberFormat {
  const key = `${locale}:${decimals}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    });
    formatters.set(key, f);
  }
  return f;
}

/** "23" or "7,5" (no unit), with Intl.NumberFormat('pt-PT'). */
export function formatProtein(grams: number, locale = "pt-PT"): string {
  const value = roundForDisplay(grams);
  return formatter(locale, value >= 10 ? 0 : 1).format(value);
}

/**
 * Grams still missing, for "Faltam X g": whole grams, rounded up (3.1 → 4, so following it
 * actually reaches the goal) and never 0 while something is missing. Decimals there were noise.
 */
export function missingGrams(grams: number): number {
  return grams <= 0 ? 0 : Math.max(1, Math.ceil(grams - 1e-9));
}

/** Number of portions for display: "1", "1,5". */
export function formatCount(count: number, locale = "pt-PT"): string {
  return formatter(locale, 1).format(count);
}

/**
 * How many portions, the way people say it: one portion is just its label ("1 iogurte"); more of a
 * "1 …" portion drops the redundant one ("2 × iogurte", not "2 × 1 iogurte"); other labels keep
 * their own number ("2 × 3 fatias finas"). Labels come from content/foods, already lowercase-able.
 */
export function formatPortions(count: number, label: string, locale = "pt-PT"): string {
  const text = label.toLowerCase();
  if (count === 1) return text;
  const single = /^1\s+(.+)$/.exec(text);
  return `${formatCount(count, locale)} × ${single ? single[1] : text}`;
}

/** Rounds to half-portion steps (0.5). */
export function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/** Rounds up to half-portion steps. */
export function ceilToHalf(value: number): number {
  return Math.ceil(value * 2 - 1e-9) / 2;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
