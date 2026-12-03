import type { Meal } from "./meals";

/** Catalog categories (display order in the filters). */
export const CATEGORIES = [
  "carne",
  "peixe",
  "marisco",
  "conservas",
  "ovos",
  "laticinios",
  "suplementos",
  "soja",
  "leguminosas",
  "cereais",
  "tuberculos",
  "frutos-secos",
  "sementes",
  "fruta",
  "legumes",
  "despensa",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** The food's role on a plate: `carb` includes fruit. */
export const ROLES = ["protein", "carb", "fat", "vegetable", "pantry"] as const;
export type Role = (typeof ROLES)[number];

/** How it is weighed: raw (what gets cooked), cooked, or as sold. */
export const WEIGHT_BASES = ["raw", "cooked", "as_sold"] as const;
export type WeightBasis = (typeof WEIGHT_BASES)[number];

export const PROCESSING_LEVELS = ["natural", "culinary", "processed", "ultra"] as const;
export type Processing = (typeof PROCESSING_LEVELS)[number];

/** The only ultra-processed foods allowed in the catalog (flagged in the UI). */
export const PROCESSING_EXCEPTIONS: readonly string[] = ["whey-sem-sabor"];

/**
 * Allergens and intolerances the person can exclude (the EU's 14, grouped the way people know
 * them: crustaceans and molluscs go under "marisco"; celery and sulphites aren't in the catalog).
 */
export const ALLERGENS = [
  "milk",
  "gluten",
  "egg",
  "fish",
  "shellfish",
  "tree-nuts",
  "peanut",
  "soy",
  "sesame",
  "lupin",
  "mustard",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

/** 1 = no preparation, 2 = quick, 3 = cooking. */
export const EASE_LEVELS = [1, 2, 3] as const;
export type Ease = (typeof EASE_LEVELS)[number];

export interface Localized<T = string> {
  pt: T;
  en: T;
}

export interface Portion {
  /** `<foodId>:<slug>` (stable: the guest state and D1 store it). */
  id: string;
  label: Localized;
  grams: number;
  default?: boolean;
}

export interface Food {
  id: string;
  name: Localized;
  category: Category;
  role: Role;
  proteinPer100g: number;
  kcalPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  weightBasis: WeightBasis;
  processing: Processing;
  portions: Portion[];
  moments: Meal[];
  ease: Ease;
  exampleRank: number;
  /** Allergens the food contains (excludes it for people who list them as restrictions). */
  allergens: Allergen[];
  tcaCode: string;
  ideas: Localized<string[]>;
}

/** The default portion (content:check guarantees there is exactly one). */
export function defaultPortion(food: Food): Portion {
  const portion = food.portions.find((p) => p.default) ?? food.portions[0];
  if (!portion) throw new Error(`Alimento sem porções: ${food.id}`);
  return portion;
}

export function findPortion(food: Food, portionId: string): Portion | undefined {
  return food.portions.find((p) => p.id === portionId);
}

export type FoodIndex = ReadonlyMap<string, Food>;

export function indexFoods(foods: readonly Food[]): FoodIndex {
  return new Map(foods.map((f) => [f.id, f]));
}
