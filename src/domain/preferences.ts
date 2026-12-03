import type { Allergen, Category, Food, FoodIndex } from "./food";
import type { MaxMinutes } from "./recipe-options";

export { ALLERGENS, type Allergen } from "./food";

/** Diet type. */
export const DIETS = ["omnivore", "pescatarian", "vegetarian", "vegan"] as const;
export type Diet = (typeof DIETS)[number];
export const DEFAULT_DIET: Diet = "omnivore";

/** Kitchen equipment the person has (goes into the recipe prompt). */
export const EQUIPMENT = ["stove", "oven", "microwave", "airfryer", "blender"] as const;
export type Equipment = (typeof EQUIPMENT)[number];
export const DEFAULT_EQUIPMENT: readonly Equipment[] = ["stove", "microwave"];

/** Time the person usually has to cook (preselects the recipe time). */
export const DEFAULT_COOK_MINUTES: MaxMinutes = 20;

/** Minimum number of chosen protein sources (the example day needs variety). */
export const MIN_LIKED_PROTEINS = 3;

/** A food's origin, for the diets. */
export type Origin = "meat" | "seafood" | "egg" | "dairy" | "honey" | "plant";

const ORIGIN_BY_CATEGORY: Partial<Record<Category, Origin>> = {
  carne: "meat",
  peixe: "seafood",
  marisco: "seafood",
  conservas: "seafood",
  ovos: "egg",
  laticinios: "dairy",
  suplementos: "dairy",
};

/** Exceptions within plant categories (the pantry has butter and honey). */
const ORIGIN_BY_ID: Readonly<Record<string, Origin>> = { manteiga: "dairy", mel: "honey" };

export function foodOrigin(food: Pick<Food, "id" | "category">): Origin {
  return ORIGIN_BY_ID[food.id] ?? ORIGIN_BY_CATEGORY[food.category] ?? "plant";
}

const DIET_ALLOWS: Record<Diet, ReadonlySet<Origin>> = {
  omnivore: new Set(["meat", "seafood", "egg", "dairy", "honey", "plant"]),
  pescatarian: new Set(["seafood", "egg", "dairy", "honey", "plant"]),
  vegetarian: new Set(["egg", "dairy", "honey", "plant"]),
  vegan: new Set(["plant"]),
};

export interface Restrictions {
  diet: Diet;
  allergies: readonly Allergen[];
}

/** Why a food is excluded (null = allowed). */
export function exclusionReason(
  food: Pick<Food, "id" | "category" | "allergens">,
  restrictions: Restrictions,
): "diet" | Allergen | null {
  if (!DIET_ALLOWS[restrictions.diet].has(foodOrigin(food))) return "diet";
  return food.allergens.find((a) => restrictions.allergies.includes(a)) ?? null;
}

/** Restrictions are absolute: an excluded food never goes into days or recipes. */
export function isAllowed(
  food: Pick<Food, "id" | "category" | "allergens">,
  restrictions: Restrictions,
): boolean {
  return exclusionReason(food, restrictions) === null;
}

export function allowedFoods<T extends Pick<Food, "id" | "category" | "allergens">>(
  foods: readonly T[],
  restrictions: Restrictions,
): T[] {
  return foods.filter((f) => isAllowed(f, restrictions));
}

/** The foods the person likes, without duplicates, unknown ids or excluded foods. */
export function cleanLikedFoods(
  liked: readonly string[],
  foods: FoodIndex,
  restrictions: Restrictions,
): string[] {
  const seen = new Set<string>();
  return liked.filter((id) => {
    const food = foods.get(id);
    if (!food || food.role === "pantry" || seen.has(id)) return false;
    seen.add(id);
    return isAllowed(food, restrictions);
  });
}

export function proteinCount(liked: readonly string[], foods: FoodIndex): number {
  return liked.filter((id) => foods.get(id)?.role === "protein").length;
}

/**
 * Suggestions for the "Do que gostas" step: the easiest, most common protein sources the person
 * can eat (preselected when nothing has been chosen yet).
 */
export function suggestedLikedFoods(
  foods: readonly Food[],
  restrictions: Restrictions,
  count = 6,
): string[] {
  return allowedFoods(foods, restrictions)
    .filter((f) => f.role === "protein" && f.processing !== "ultra")
    .sort((a, b) => b.exampleRank - a.exampleRank || a.id.localeCompare(b.id))
    .slice(0, count)
    .map((f) => f.id);
}
