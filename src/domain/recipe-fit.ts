import { defaultPortion, type FoodIndex } from "./food";
import { clamp, proteinForGrams } from "./protein";
import { RECIPE_TARGET_TOLERANCE } from "./recipe-options";
import { MEAT_FISH_MAX_G, isMeatOrFish, servingMaxGrams } from "./serving-limits";

export interface Ingredient {
  foodId: string;
  /** Grams for the whole recipe (all servings). */
  grams: number;
}

/** Never less than this per serving of a protein source (4 g of chicken isn't a recipe). */
const MIN_GRAMS_PER_SERVING = 20;
/** How much the app may change the protein sources (multiplier) without distorting the recipe. */
const FACTOR = { min: 0.4, max: 2.5 } as const;

/** Protein per serving, computed by the app from the TCA (never by the AI). */
export function proteinPerServingOf(
  ingredients: readonly Ingredient[],
  servings: number,
  foods: FoodIndex,
): number {
  const total = ingredients.reduce((sum, i) => {
    const food = foods.get(i.foodId);
    return sum + (food ? proteinForGrams(i.grams, food.proteinPer100g) : 0);
  }, 0);
  return total / servings;
}

/**
 * Kitchen grams, after the app changes a quantity (servings or protein): multiples of 5 from 20 g,
 * at least 1 g below that, and eggs as whole eggs per serving.
 */
export function kitchenGrams(
  foodId: string,
  grams: number,
  servings: number,
  foods: FoodIndex,
): number {
  const food = foods.get(foodId);
  if (food?.category === "ovos") {
    const unit = defaultPortion(food).grams;
    return Math.max(1, Math.round(grams / servings / unit)) * unit * servings;
  }
  return grams >= 20 ? Math.round(grams / 5) * 5 : Math.max(1, Math.round(grams));
}

/**
 * Adjusts the amounts of the protein sources so protein per serving gets close to `targetG`
 * (within `RECIPE_TARGET_TOLERANCE`, only amounts above the limits change). Sides and pantry stay
 * as the AI wrote them; each source stays between 20 g and its limit per serving, and meat and fish
 * never add up to more than `MEAT_FISH_MAX_G`: what they can't give goes to the other sources and,
 * past that, the recipe stays realistic below the target. Returns the recipe and whether it
 * changed; the caller decides if the result is close enough.
 */
export function fitProtein(
  ingredients: readonly Ingredient[],
  servings: number,
  targetG: number,
  foods: FoodIndex,
): { ingredients: Ingredient[]; adjusted: boolean } {
  const current = proteinPerServingOf(ingredients, servings, foods);
  // Amounts per serving while adjusting
  const sources = ingredients.flatMap((ingredient, index) => {
    const food = foods.get(ingredient.foodId);
    if (food?.role !== "protein") return [];
    const written = ingredient.grams / servings;
    const max = servingMaxGrams(food);
    return [{ index, food, written, max, grams: written }];
  });
  const giving = (list: typeof sources) =>
    list.reduce((sum, s) => sum + proteinForGrams(s.grams, s.food.proteinPer100g), 0);
  const fromSources = giving(sources);
  if (fromSources <= 0) return { ingredients: [...ingredients], adjusted: false };
  const rest = current - fromSources;
  const close = targetG <= 0 || Math.abs(current - targetG) <= targetG * RECIPE_TARGET_TOLERANCE;
  const factor = close ? 1 : clamp((targetG - rest) / fromSources, FACTOR.min, FACTOR.max);

  for (const s of sources) {
    s.grams = clamp(s.written * factor, Math.min(MIN_GRAMS_PER_SERVING, s.written), s.max);
  }
  const meat = sources.filter((s) => isMeatOrFish(s.food));
  const meatGrams = meat.reduce((sum, s) => sum + s.grams, 0);
  if (meatGrams > MEAT_FISH_MAX_G) {
    for (const s of meat) s.grams *= MEAT_FISH_MAX_G / meatGrams;
  }
  // What the limits took away goes to the sources that still have room (complements first in line)
  for (const s of sources.filter((x) => !isMeatOrFish(x.food))) {
    const missing = targetG - rest - giving(sources);
    if (missing <= targetG * RECIPE_TARGET_TOLERANCE) break;
    const most = Math.min(s.max, s.written * FACTOR.max);
    s.grams = Math.max(s.grams, Math.min(most, s.grams + (missing * 100) / s.food.proteinPer100g));
  }

  const next = ingredients.map((i) => ({ ...i }));
  for (const s of sources) {
    if (s.grams === s.written) continue;
    const grams = kitchenGrams(s.food.id, s.grams * servings, servings, foods);
    next[s.index] = { foodId: s.food.id, grams: Math.min(s.max * servings, grams) };
  }
  // Rounding to 5 g may put two kinds of fish a few grams over the limit
  const meatIds = new Set(meat.map((s) => s.food.id));
  const meatNext = next.filter((i) => meatIds.has(i.foodId));
  let over = meatNext.reduce((sum, i) => sum + i.grams, 0) - MEAT_FISH_MAX_G * servings;
  for (const i of meatNext.sort((a, b) => b.grams - a.grams)) {
    if (over <= 0) break;
    const cut = Math.min(Math.ceil(over / 5) * 5, i.grams);
    i.grams -= cut;
    over -= cut;
  }
  const adjusted = next.some((i, index) => i.grams !== ingredients[index]?.grams);
  return { ingredients: next, adjusted };
}
