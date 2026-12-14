import { defaultPortion, type FoodIndex } from "./food";
import { proteinForGrams } from "./protein";
import { RECIPE_TARGET_TOLERANCE } from "./recipe-options";

export interface Ingredient {
  foodId: string;
  /** Grams for the whole recipe (all servings). */
  grams: number;
}

/** At most 3 usual portions per serving (the same rule as the recipe validation). */
const MAX_PORTIONS_PER_SERVING = 3;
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
 * (within `RECIPE_TARGET_TOLERANCE`, it leaves them alone). Sides and pantry stay as the AI wrote
 * them; each source stays between 20 g and 3 usual portions per serving. Returns the recipe
 * (unchanged or adjusted) and whether it changed; the caller decides if the result is close enough.
 */
export function fitProtein(
  ingredients: readonly Ingredient[],
  servings: number,
  targetG: number,
  foods: FoodIndex,
): { ingredients: Ingredient[]; adjusted: boolean } {
  const current = proteinPerServingOf(ingredients, servings, foods);
  if (targetG <= 0 || Math.abs(current - targetG) <= targetG * RECIPE_TARGET_TOLERANCE) {
    return { ingredients: [...ingredients], adjusted: false };
  }
  const isSource = (i: Ingredient) => foods.get(i.foodId)?.role === "protein";
  const fromSources = proteinPerServingOf(ingredients.filter(isSource), servings, foods);
  if (fromSources <= 0) return { ingredients: [...ingredients], adjusted: false };
  const rest = current - fromSources;
  const factor = Math.min(FACTOR.max, Math.max(FACTOR.min, (targetG - rest) / fromSources));

  const next = ingredients.map((i) => {
    const food = foods.get(i.foodId);
    if (!food || !isSource(i)) return { ...i };
    const max = MAX_PORTIONS_PER_SERVING * defaultPortion(food).grams * servings;
    const min = Math.min(MIN_GRAMS_PER_SERVING * servings, i.grams);
    const grams = Math.min(max, Math.max(min, i.grams * factor));
    return {
      foodId: i.foodId,
      grams: Math.min(max, kitchenGrams(i.foodId, grams, servings, foods)),
    };
  });
  const adjusted = next.some((i, index) => i.grams !== ingredients[index]!.grams);
  return { ingredients: next, adjusted };
}
