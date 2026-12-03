import type { Food, FoodIndex } from "./food";
import type { Meal } from "./meals";
import type { NewItem } from "./plan";
import { PORTION_COUNT, clamp, roundToHalf } from "./protein";

export interface RecipeIngredient {
  foodId: string;
  /** Grams for the whole recipe (all servings). */
  grams: number;
}

/** The portion that best represents the grams (in half portions, between 0.5 and 4). */
export function closestPortion(food: Food, grams: number): { portionId: string; count: number } {
  let best: { portionId: string; count: number; error: number; isDefault: boolean } | null = null;
  for (const portion of food.portions) {
    const count = clamp(roundToHalf(grams / portion.grams), PORTION_COUNT.min, PORTION_COUNT.max);
    const error = Math.abs(count * portion.grams - grams);
    const isDefault = portion.default === true;
    if (
      !best ||
      error < best.error - 1e-9 ||
      (Math.abs(error - best.error) < 1e-9 && isDefault && !best.isDefault)
    ) {
      best = { portionId: portion.id, count, error, isDefault };
    }
  }
  return { portionId: best!.portionId, count: best!.count };
}

/**
 * "Usar no meu almoço": the ingredients of one serving of the recipe as day items. The pantry
 * (olive oil, spices) is left out; repeated ingredients are added up; foods the person can't eat
 * (`allowed`) or that no longer exist are left out.
 */
export function recipeToItems(
  ingredients: readonly RecipeIngredient[],
  servings: number,
  meal: Meal,
  foods: FoodIndex,
  allowed: (food: Food) => boolean = () => true,
): NewItem[] {
  const perFood = new Map<string, { food: Food; grams: number }>();
  for (const i of ingredients) {
    const food = foods.get(i.foodId);
    if (!food || food.role === "pantry" || !allowed(food)) continue;
    const grams = (perFood.get(food.id)?.grams ?? 0) + i.grams / Math.max(1, servings);
    perFood.set(food.id, { food, grams });
  }
  return [...perFood.values()].map(({ food, grams }) => ({
    meal,
    foodId: food.id,
    ...closestPortion(food, grams),
  }));
}
