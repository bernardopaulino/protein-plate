import { defaultPortionProtein, matchesSearch } from "@/content/catalog";
import type { Food } from "@/domain/food";
import type { Meal } from "@/domain/meals";

/** How many foods the sheet suggests before a search, and how many a search shows. */
export const SUGGESTED = 12;
const FOUND = 30;

/**
 * The foods to add to a meal, best first: suited to the meal, liked, a protein source, easier and
 * with more protein. Without a search, a short list of suggestions that leaves out what the meal
 * already has (`inMeal`); a search looks through every food the person can eat.
 */
export function mealFoods({
  foods,
  meal,
  query,
  preferred,
  inMeal,
}: {
  foods: readonly Food[];
  meal: Meal;
  query: string;
  preferred: ReadonlySet<string>;
  inMeal: ReadonlySet<string>;
}): Food[] {
  const searching = query.trim() !== "";
  /** 0 before 1: each criterion only decides when the ones before it tie. */
  const order = (f: Food) => [
    f.moments.includes(meal) ? 0 : 1,
    preferred.has(f.id) ? 0 : 1,
    f.role === "protein" ? 0 : 1,
    f.ease,
    -defaultPortionProtein(f),
  ];
  return foods
    .filter((f) => f.role !== "pantry")
    .filter((f) =>
      searching ? matchesSearch(f, query) : f.moments.includes(meal) && !inMeal.has(f.id),
    )
    .map((food) => ({ food, by: order(food) }))
    .sort((a, b) => {
      const at = a.by.findIndex((value, i) => value !== b.by[i]);
      return at === -1 ? 0 : (a.by[at] ?? 0) - (b.by[at] ?? 0);
    })
    .slice(0, searching ? FOUND : SUGGESTED)
    .map(({ food }) => food);
}
