import { MEALS, type Meal } from "./meals";
import { PORTION_COUNT, clamp, roundToHalf, type PlanItem } from "./protein";

export interface NewItem {
  meal: Meal;
  foodId: string;
  portionId: string;
  count: number;
}

const normalizeCount = (count: number) =>
  clamp(roundToHalf(count), PORTION_COUNT.min, PORTION_COUNT.max);

/**
 * Adds a food to a meal. If the same portion is already in that meal, adds up the portions (up
 * to 4) instead of repeating the item.
 */
export function addItem(items: readonly PlanItem[], item: NewItem, id: string): PlanItem[] {
  const existing = items.find(
    (i) => i.meal === item.meal && i.foodId === item.foodId && i.portionId === item.portionId,
  );
  if (existing) {
    return items.map((i) =>
      i === existing ? { ...i, count: normalizeCount(i.count + item.count) } : i,
    );
  }
  return [...items, { id, ...item, count: normalizeCount(item.count) }];
}

/** Changes the number of portions (steps of 0.5, between 0.5 and 4). */
export function setItemCount(items: readonly PlanItem[], id: string, count: number): PlanItem[] {
  return items.map((i) => (i.id === id ? { ...i, count: normalizeCount(count) } : i));
}

export function removeItem(items: readonly PlanItem[], id: string): PlanItem[] {
  return items.filter((i) => i.id !== id);
}

/** Drops items from meals that are no longer part of the day (when the meals change). */
export function keepMeals(items: readonly PlanItem[], meals: readonly Meal[]): PlanItem[] {
  return items.filter((i) => meals.includes(i.meal));
}

/** What a meal has, in order (the ids don't matter: the server writes new ones on every save). */
const contents = (items: readonly PlanItem[], meal: Meal) =>
  items
    .filter((i) => i.meal === meal)
    .map((i) => `${i.portionId}×${i.count}`)
    .join();

/** The meals whose foods or portions are not the same in both days. */
export function changedMeals(before: readonly PlanItem[], after: readonly PlanItem[]): Meal[] {
  return MEALS.filter((meal) => contents(before, meal) !== contents(after, meal));
}
