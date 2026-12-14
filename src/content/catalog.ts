import { FOODS } from "@/content/foods.generated";
import { defaultPortion, indexFoods, type Food, type Portion } from "@/domain/food";
import { portionProtein } from "@/domain/protein";
import type { Locale } from "@/i18n/routing";
import { normalizeSearch } from "@/lib/search";

/** The typed catalog (generated from content/foods at build time) and its index by id. */
export const CATALOG: readonly Food[] = FOODS;
export const FOOD_INDEX = indexFoods(FOODS);

export function foodName(food: Food, locale: Locale): string {
  return food.name[locale];
}

/**
 * A food's name by id. Stored days, profiles and recipes can be older than the catalog, so an id
 * that is no longer there shows as itself instead of breaking the page.
 */
export function foodNameById(id: string, locale: Locale): string {
  const food = FOOD_INDEX.get(id);
  return food ? foodName(food, locale) : id;
}

/** The foods of a recipe's ingredients, in order, without the pantry and without ids no longer in the catalog. */
export function recipeFoods(ingredients: readonly { foodId: string }[]): Food[] {
  return ingredients.flatMap((i) => {
    const food = FOOD_INDEX.get(i.foodId);
    return food && food.role !== "pantry" ? [food] : [];
  });
}

export function portionLabel(portion: Portion, locale: Locale): string {
  return portion.label[locale];
}

/** Protein in the default portion (the highlighted number on the cards). */
export function defaultPortionProtein(food: Food): number {
  return portionProtein(food, defaultPortion(food).id, 1);
}

/** Foods shown in the catalog and in "Adicionar" (pantry items only go into recipes). */
export const LISTED_FOODS: readonly Food[] = FOODS.filter((f) => f.role !== "pantry");

export function matchesSearch(food: Food, query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  return normalizeSearch(`${food.name.pt} ${food.name.en}`).includes(q);
}
