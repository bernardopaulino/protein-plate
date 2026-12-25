import { defaultPortion, type Category, type Food, type FoodIndex } from "./food";

/**
 * What a person realistically eats in one meal. Every place that picks amounts (the example day,
 * the suggestions, the recipes and their validation) uses these limits: a high protein target is
 * reached with a complement (chickpeas, eggs, cheese), never with 400 g of chicken or 700 g of beans.
 */

/** Foods that share one limit per meal, all added up. */
export const LIMIT_GROUPS = ["meatFish", "pulses"] as const;
export type LimitGroup = (typeof LIMIT_GROUPS)[number];

export const GROUP_MAX_G = {
  /** Meat, fish and seafood (canned too). */
  meatFish: 200,
  /** Beans, chickpeas, lentils, peas, edamame and soybeans. */
  pulses: 300,
} as const satisfies Record<LimitGroup, number>;

/** Usual portions of any other protein source in one meal. */
const SOURCE_PORTIONS = 2;
/** Usual portions of carbs, vegetables, fruit and nuts in one meal. */
const SIDE_PORTIONS = 2;
/** Usual portions of pantry foods: they are small (a clove of garlic, a spoon of olive oil). */
const PANTRY_PORTIONS = 3;
/** Eggs come one by one: 3 are still a normal omelette. */
const EGGS_MIN_LIMIT_G = 150;

const MEAT_FISH: ReadonlySet<Category> = new Set(["carne", "peixe", "marisco", "conservas"]);

type Grouped = Pick<Food, "category" | "weightBasis">;

/** The shared limit a food counts for, or null (only its own limit applies). */
export function limitGroup(food: Grouped): LimitGroup | null {
  if (MEAT_FISH.has(food.category)) return "meatFish";
  // Soy eaten as beans (edamame, cooked soybeans); tofu and tempeh are sold ready and don't count
  const soybeans = food.category === "soja" && food.weightBasis === "cooked";
  return food.category === "leguminosas" || soybeans ? "pulses" : null;
}

export const isMeatOrFish = (food: Grouped) => limitGroup(food) === "meatFish";

/** The most of a food in one serving, in grams (foods in a group also share `GROUP_MAX_G`). */
export function servingMaxGrams(food: Food): number {
  const portion = defaultPortion(food).grams;
  if (food.role === "pantry") return PANTRY_PORTIONS * portion;
  if (food.role !== "protein") return SIDE_PORTIONS * portion;
  const max = SOURCE_PORTIONS * portion;
  const group = limitGroup(food);
  if (group) return Math.min(GROUP_MAX_G[group], max);
  return food.category === "ovos" ? Math.max(EGGS_MIN_LIMIT_G, max) : max;
}

/** Grams that still fit in a food's shared limit, given what the meal already has. */
export function groupRoom(food: Food, others: readonly { food: Food; grams: number }[]): number {
  const group = limitGroup(food);
  if (!group) return Number.POSITIVE_INFINITY;
  const used = others.reduce((sum, o) => (limitGroup(o.food) === group ? sum + o.grams : sum), 0);
  return Math.max(0, GROUP_MAX_G[group] - used);
}

/** Grams of a group's foods in a list of ingredients. */
export function groupGrams(
  group: LimitGroup,
  ingredients: readonly { foodId: string; grams: number }[],
  foods: FoodIndex,
): number {
  return ingredients.reduce((sum, i) => {
    const food = foods.get(i.foodId);
    return food && limitGroup(food) === group ? sum + i.grams : sum;
  }, 0);
}

/** The most protein these foods give together in one serving, within the limits. */
export function proteinReachOf(foods: readonly Food[]): number {
  const taken: { food: Food; grams: number }[] = [];
  for (const food of [...foods].sort((a, b) => b.proteinPer100g - a.proteinPer100g)) {
    taken.push({ food, grams: Math.min(servingMaxGrams(food), groupRoom(food, taken)) });
  }
  return taken.reduce((sum, t) => sum + (t.grams * t.food.proteinPer100g) / 100, 0);
}

/** The most protein one food gives in one serving. */
export const proteinReach = (food: Food) => proteinReachOf([food]);

/** Below this share of the target, the sources in a meal aren't enough: add a complement. */
export const REACH_MIN = 0.85;
/** A meal's main source gives at least this much; above it, complements do the rest. */
const MAIN_SOURCE_MIN_G = 24;

/** What the first protein source of a meal has to be able to give. */
export const mainSourceMin = (targetG: number) => Math.min(targetG * REACH_MIN, MAIN_SOURCE_MIN_G);
