import type { Food } from "./food";
import type { Meal } from "./meals";
import { recipeBase } from "./recipe-base";

export interface DayBasesInput {
  /** The person's meals, in day order. */
  meals: readonly Meal[];
  /** What the person can eat (pantry already left out). */
  foods: readonly Food[];
  preferred: ReadonlySet<string>;
  preWorkoutMeal: Meal | null;
  noCooking: boolean;
  /** Has a stove or microwave (see `needsBoiling`). */
  canBoil: boolean;
  /** Each meal's target (the base picks proteins that reach it). */
  targets: ReadonlyMap<Meal, number>;
  /** Varies the whole day (integer ≥ 0). */
  seed: number;
}

/**
 * The full day's bases: one per meal, completed by the app as for a recipe with no chosen foods,
 * but without repeating foods across meals while there are alternatives (a day with chicken at
 * lunch and at dinner is not what people expect).
 */
export function dayRecipeBases(input: DayBasesInput): Map<Meal, Food[]> {
  const used = new Set<string>();
  const bases = new Map<Meal, Food[]>();
  input.meals.forEach((meal, index) => {
    const base = recipeBase({
      meal,
      chosen: [],
      foods: input.foods,
      preferred: input.preferred,
      preWorkout: meal === input.preWorkoutMeal,
      seed: input.seed + index * 13,
      noCooking: input.noCooking,
      canBoil: input.canBoil,
      avoid: used,
      targetG: input.targets.get(meal),
    });
    for (const food of base) used.add(food.id);
    bases.set(meal, base);
  });
  return bases;
}
