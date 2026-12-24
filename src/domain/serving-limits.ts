import { defaultPortion, type Category, type Food, type FoodIndex } from "./food";

/**
 * What a person realistically eats in one meal. Every place that picks amounts (the example day,
 * the suggestions, the recipes and their validation) uses these limits: a high protein target is
 * reached with a complement (chickpeas, eggs, cheese), never with 400 g of chicken.
 */

/** Meat, fish and seafood (canned too) in one meal, all added up. */
export const MEAT_FISH_MAX_G = 200;
/** Usual portions of any other protein source in one meal. */
const SOURCE_PORTIONS = 2;
/** Usual portions of sides and pantry in one meal. */
const SIDE_PORTIONS = 3;
/** Eggs come one by one: 3 are still a normal omelette. */
const EGGS_MIN_LIMIT_G = 150;

const MEAT_FISH: ReadonlySet<Category> = new Set(["carne", "peixe", "marisco", "conservas"]);

export const isMeatOrFish = (food: Pick<Food, "category">) => MEAT_FISH.has(food.category);

/** The most of a food in one serving, in grams (meat and fish also share `MEAT_FISH_MAX_G`). */
export function servingMaxGrams(food: Food): number {
  const portion = defaultPortion(food).grams;
  if (food.role !== "protein") return SIDE_PORTIONS * portion;
  const max = SOURCE_PORTIONS * portion;
  if (isMeatOrFish(food)) return Math.min(MEAT_FISH_MAX_G, max);
  return food.category === "ovos" ? Math.max(EGGS_MIN_LIMIT_G, max) : max;
}

/** Grams of meat and fish in a list of ingredients. */
export function meatFishGrams(
  ingredients: readonly { foodId: string; grams: number }[],
  foods: FoodIndex,
): number {
  return ingredients.reduce((sum, i) => {
    const food = foods.get(i.foodId);
    return food && isMeatOrFish(food) ? sum + i.grams : sum;
  }, 0);
}

/** The most protein these foods give together in one serving, within the limits. */
export function proteinReachOf(foods: readonly Food[]): number {
  let meatLeft = MEAT_FISH_MAX_G;
  let total = 0;
  for (const food of [...foods].sort((a, b) => b.proteinPer100g - a.proteinPer100g)) {
    let grams = servingMaxGrams(food);
    if (isMeatOrFish(food)) {
      grams = Math.min(grams, meatLeft);
      meatLeft -= grams;
    }
    total += (grams * food.proteinPer100g) / 100;
  }
  return total;
}

/** The most protein one food gives in one serving. */
export const proteinReach = (food: Food) => proteinReachOf([food]);

/** Below this share of the target, the sources in a meal aren't enough: add a complement. */
export const REACH_MIN = 0.85;
/** A meal's main source gives at least this much; above it, complements do the rest. */
const MAIN_SOURCE_MIN_G = 24;

/** What the first protein source of a meal has to be able to give. */
export const mainSourceMin = (targetG: number) => Math.min(targetG * REACH_MIN, MAIN_SOURCE_MIN_G);
