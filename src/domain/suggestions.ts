import { defaultPortion, findPortion, type Category, type Food, type FoodIndex } from "./food";
import { mealTargets, sortMeals, type Meal } from "./meals";
import {
  ceilToHalf,
  clamp,
  mealProtein,
  portionProtein,
  totalProtein,
  type PlanItem,
} from "./protein";
import { groupRoom, isMeatOrFish, limitGroup } from "./serving-limits";
import { RECIPE_TARGET_TOLERANCE } from "./recipe-options";

/** How many suggestions the "Para fechar a meta" panel shows. */
export const SUGGESTION_COUNT = 3;
/** Max portions in a suggestion. */
const MAX_COUNT = 2;
/** Penalty (g) per ease level above 1 (cooking costs more than opening a pack). */
const EASE_PENALTY_G = 4;

export interface Suggestion {
  foodId: string;
  portionId: string;
  count: number;
  protein: number;
  /** The meal the suggestion goes into (the compatible one furthest from its target). */
  meal: Meal;
  /** true when the suggestion alone covers what is missing. */
  covers: boolean;
}

export interface CloseGoalInput {
  target: number;
  items: readonly PlanItem[];
  meals: readonly Meal[];
  postWorkoutMeal?: Meal | null;
  foods: readonly Food[];
  foodIndex: FoodIndex;
}

export type CloseGoalResult =
  | { reached: true; missing: 0; suggestions: [] }
  | { reached: false; missing: number; suggestions: Suggestion[] };

/** What is missing (never negative). */
export function missingProtein(target: number, total: number): number {
  return Math.max(0, target - total);
}

/** The compatible meal furthest from its target (the earliest in the day on a tie). */
function bestMealFor(food: Food, gaps: ReadonlyMap<Meal, number>): Meal | undefined {
  let best: Meal | undefined;
  let bestGap = Number.NEGATIVE_INFINITY;
  for (const [meal, gap] of gaps) {
    if (food.moments.includes(meal) && gap > bestGap) {
      best = meal;
      bestGap = gap;
    }
  }
  return best;
}

/** The foods already in a meal, in grams. */
function mealFoods(items: readonly PlanItem[], meal: Meal, foods: FoodIndex) {
  return items.flatMap((item) => {
    const food = item.meal === meal ? foods.get(item.foodId) : undefined;
    const portion = food && findPortion(food, item.portionId);
    return food && portion ? [{ food, grams: portion.grams * item.count }] : [];
  });
}

/**
 * Closing the goal: for each protein source, the portions (up to 2, and never more meat, fish or
 * pulses than a meal takes) that cover what is missing;
 * sorts by distance from the target, penalizing what takes more work; returns 3 from different
 * categories. If none covers it all, the ones that come closest.
 */
export function closeTheGoal(input: CloseGoalInput): CloseGoalResult {
  const total = totalProtein(input.items, input.foodIndex);
  const missing = missingProtein(input.target, total);
  if (missing <= 0) return { reached: true, missing: 0, suggestions: [] };

  const meals = sortMeals(input.meals);
  const targets = mealTargets(input.target, meals, input.postWorkoutMeal ?? null);
  const gaps = new Map(
    [...targets].map(
      ([m, t]) => [m, t - mealProtein([...input.items], m, input.foodIndex)] as const,
    ),
  );
  const inPlan = new Set(input.items.map((i) => i.foodId));

  const scored = input.foods
    .filter((f) => f.role === "protein" && f.processing !== "ultra")
    .flatMap((food) => {
      const meal = bestMealFor(food, gaps);
      if (!meal) return [];
      const portion = defaultPortion(food);
      const perPortion = portionProtein(food, portion.id, 1);
      if (perPortion <= 0) return [];
      const room = groupRoom(food, mealFoods(input.items, meal, input.foodIndex)) / portion.grams;
      const max = Math.min(MAX_COUNT, Math.floor(room * 2) / 2);
      if (max < 1) return [];
      const count = clamp(ceilToHalf(missing / perPortion), 1, max);
      const protein = perPortion * count;
      const covers = protein >= missing - 1e-9;
      const score =
        Math.abs(protein - missing) +
        EASE_PENALTY_G * (food.ease - 1) +
        // What is already in the day ranks lower (variety), without being excluded
        (inPlan.has(food.id) ? 2 : 0);
      return [
        {
          food,
          suggestion: { foodId: food.id, portionId: portion.id, count, protein, meal, covers },
          score,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.suggestion.covers) - Number(a.suggestion.covers) ||
        (a.suggestion.covers ? a.score - b.score : b.suggestion.protein - a.suggestion.protein) ||
        a.food.id.localeCompare(b.food.id),
    );

  const usedCategories = new Set<Category>();
  const suggestions: Suggestion[] = [];
  for (const { food, suggestion } of scored) {
    if (usedCategories.has(food.category)) continue;
    usedCategories.add(food.category);
    suggestions.push(suggestion);
    if (suggestions.length === SUGGESTION_COUNT) break;
  }
  return { reached: false, missing, suggestions };
}

/** The recipe gets (about) to the meal's target: nothing to add. */
export const reachesTarget = (proteinG: number, targetG: number) =>
  proteinG >= targetG * (1 - RECIPE_TARGET_TOLERANCE);

/**
 * What to eat with a recipe that stays below the meal's target, because realistic amounts don't get
 * there: one food that suits the meal and isn't in the recipe, never more meat or fish, nor pulses
 * on top of the recipe's.
 */
export function recipeTopUp(input: {
  proteinG: number;
  targetG: number;
  meal: Meal;
  recipeFoodIds: readonly string[];
  /** Only what the person can eat. */
  foods: readonly Food[];
  foodIndex: FoodIndex;
}): Suggestion | null {
  if (reachesTarget(input.proteinG, input.targetG)) return null;
  const inRecipe = input.recipeFoodIds.flatMap((id) => input.foodIndex.get(id) ?? []);
  const hasPulses = inRecipe.some((f) => limitGroup(f) === "pulses");
  const { suggestions } = closeTheGoal({
    target: input.targetG - input.proteinG,
    items: [],
    meals: [input.meal],
    foods: input.foods.filter(
      (f) =>
        !isMeatOrFish(f) &&
        !(hasPulses && limitGroup(f) === "pulses") &&
        !input.recipeFoodIds.includes(f.id),
    ),
    foodIndex: input.foodIndex,
  });
  return suggestions[0] ?? null;
}
