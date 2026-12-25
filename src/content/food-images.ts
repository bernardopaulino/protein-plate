import { FOOD_INDEX } from "@/content/catalog";
import { FOOD_IMAGES } from "@/content/food-images.generated";
import { itemProtein, proteinForGrams, type PlanItem } from "@/domain/protein";

/**
 * What a plate shows: the food that gives the most protein, among those with an image that really
 * shows them. Null is an empty plate, never a food that isn't there.
 */
function plateImage(foods: readonly { foodId: string; protein: number }[]): string | null {
  let best: { image: string; protein: number } | null = null;
  for (const { foodId, protein } of foods) {
    const image = FOOD_IMAGES[foodId];
    if (image && (!best || protein > best.protein)) best = { image, protein };
  }
  return best?.image ?? null;
}

/** The plate of a meal, from its foods. */
export function mealPlate(items: readonly PlanItem[]): string | null {
  return plateImage(
    items.map((item) => ({ foodId: item.foodId, protein: itemProtein(item, FOOD_INDEX) })),
  );
}

/** The plate of a recipe, from its ingredients. */
export function recipePlate(
  ingredients: readonly { foodId: string; grams: number }[],
): string | null {
  return plateImage(
    ingredients.map(({ foodId, grams }) => ({
      foodId,
      protein: proteinForGrams(grams, FOOD_INDEX.get(foodId)?.proteinPer100g ?? 0),
    })),
  );
}
