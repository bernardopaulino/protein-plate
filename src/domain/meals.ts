import { isOneOf } from "./one-of";

/** The six meal types, always in this order. */
export const MEALS = [
  "pequeno-almoco",
  "meio-da-manha",
  "almoco",
  "lanche",
  "jantar",
  "ceia",
] as const;
export type Meal = (typeof MEALS)[number];

/** One value per meal (the compiler checks that none is missing). */
export function byMeal<T>(value: (meal: Meal) => T): Record<Meal, T> {
  return {
    "pequeno-almoco": value("pequeno-almoco"),
    "meio-da-manha": value("meio-da-manha"),
    almoco: value("almoco"),
    lanche: value("lanche"),
    jantar: value("jantar"),
    ceia: value("ceia"),
  };
}

/** Plated meals (lunch and dinner): the ones that weigh the most. The others are light meals. */
export const MAIN_MEALS: ReadonlySet<Meal> = new Set(["almoco", "jantar"]);

/** Light meal (breakfast, mid-morning, snack, supper): no lunch-style "plate". */
export const isLightMeal = (meal: Meal) => !MAIN_MEALS.has(meal);

/**
 * Each meal's weight in the daily target: lunch and dinner 3, breakfast 2, mid-morning, snack and
 * supper 1 (decided on 2026-11-08: plated meals get more protein, light ones less).
 */
export const MEAL_WEIGHTS: Readonly<Record<Meal, 1 | 2 | 3>> = {
  "pequeno-almoco": 2,
  "meio-da-manha": 1,
  almoco: 3,
  lanche: 1,
  jantar: 3,
  ceia: 1,
};

/** The post-workout meal weighs at least this (a post-workout snack counts like breakfast). */
export const POST_WORKOUT_MIN_WEIGHT = 2;

export const MEAL_COUNTS = [2, 3, 4, 5, 6] as const;
export type MealCount = (typeof MEAL_COUNTS)[number];

export const isMealCount = (value: unknown): value is MealCount => isOneOf(MEAL_COUNTS, value);

/** Preselected combination for each number of meals. */
export const DEFAULT_COMBINATIONS: Record<MealCount, readonly Meal[]> = {
  2: ["almoco", "jantar"],
  3: ["pequeno-almoco", "almoco", "jantar"],
  4: ["pequeno-almoco", "almoco", "lanche", "jantar"],
  5: ["pequeno-almoco", "meio-da-manha", "almoco", "lanche", "jantar"],
  6: ["pequeno-almoco", "meio-da-manha", "almoco", "lanche", "jantar", "ceia"],
};

export function isMeal(value: unknown): value is Meal {
  return isOneOf(MEALS, value);
}

/** The meals in day order, without duplicates. */
export function sortMeals(meals: readonly Meal[]): Meal[] {
  const chosen = new Set(meals);
  return MEALS.filter((m) => chosen.has(m));
}

/** The post-workout meal only counts if it is one of the chosen ones (it never adds a meal). */
export function normalizePostWorkout(
  meals: readonly Meal[],
  postWorkoutMeal: Meal | null | undefined,
): Meal | null {
  return postWorkoutMeal && meals.includes(postWorkoutMeal) ? postWorkoutMeal : null;
}

/**
 * Meals around the workout: each must be one of the chosen meals and they can't be the same one
 * (if they match, only the post-workout one stays). The pre-workout meal doesn't change its weight.
 */
export function normalizeTraining(
  meals: readonly Meal[],
  preWorkoutMeal: Meal | null | undefined,
  postWorkoutMeal: Meal | null | undefined,
): { preWorkoutMeal: Meal | null; postWorkoutMeal: Meal | null } {
  const post = normalizePostWorkout(meals, postWorkoutMeal);
  const pre = normalizePostWorkout(meals, preWorkoutMeal);
  return { preWorkoutMeal: pre !== null && pre !== post ? pre : null, postWorkoutMeal: post };
}

/** A meal's weight (`MEAL_WEIGHTS`); the post-workout meal weighs at least 2. */
export function mealWeight(meal: Meal, postWorkoutMeal: Meal | null = null): 1 | 2 | 3 {
  const weight = MEAL_WEIGHTS[meal];
  return meal === postWorkoutMeal && weight < POST_WORKOUT_MIN_WEIGHT
    ? POST_WORKOUT_MIN_WEIGHT
    : weight;
}

/**
 * meal_target = target × meal_weight / sum_of_chosen_weights (exact values; rounding is left to
 * the display).
 */
export function mealTargets(
  dailyTargetG: number,
  meals: readonly Meal[],
  postWorkoutMeal: Meal | null = null,
): Map<Meal, number> {
  const ordered = sortMeals(meals);
  const post = normalizePostWorkout(ordered, postWorkoutMeal);
  const totalWeight = ordered.reduce((sum, m) => sum + mealWeight(m, post), 0);
  return new Map(ordered.map((m) => [m, (dailyTargetG * mealWeight(m, post)) / totalWeight]));
}

export function mealTarget(
  dailyTargetG: number,
  meals: readonly Meal[],
  meal: Meal,
  postWorkoutMeal: Meal | null = null,
): number {
  return mealTargets(dailyTargetG, meals, postWorkoutMeal).get(meal) ?? 0;
}
