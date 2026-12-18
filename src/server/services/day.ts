import { and, asc, eq, inArray, notInArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { SaveDayOutcome } from "@/domain/contracts/account";
import type { PlanItemInput } from "@/domain/contracts/plan";
import { findPortion, type FoodIndex } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { addItem, type NewItem } from "@/domain/plan";
import { isAllowed } from "@/domain/preferences";
import { recipeToItems } from "@/domain/recipe-to-day";
import type { Db } from "../db/client-core";
import {
  dayPlans,
  mealRecipes,
  planItems,
  profiles,
  recipeIngredients,
  recipes,
} from "../db/schema";
import { loadProfile, restrictionsOf, toProfile, type Profile } from "./profile";

/*
 * The person's day ("Today"): items per meal, saving and adding, and the recipes used in each meal.
 * Item ids are always generated here.
 *
 * Concurrency: `day_plans.revision` moves forward by exactly one on every write, and a trigger
 * (migration 0008) aborts any batch that tries to write on top of an older revision. Saves from the
 * screen send the revision they are based on and get the latest day back on a conflict; changes
 * made on the server (catalog, recipes, preferences) reload and try again.
 */

/** v1 has a single plan per person. */
export const DEFAULT_PLAN_NAME = "hoje";

/** How many times a server-side change is retried when another write lands in between. */
const MAX_WRITE_ATTEMPTS = 3;

/** One statement of a batch; batches are non-empty tuples. */
type Query = BatchItem<"sqlite">;
export type Queries = [Query, ...Query[]];

/** The stored day: its plan id (a new one when there is no plan yet), items and revision. */
export interface DayState {
  planId: string;
  items: PlanItemInput[];
  /** 0 before the first write. */
  revision: number;
}

export interface StoredDay {
  profile: Profile | null;
  items: PlanItemInput[];
  revision: number;
}

/** Only items whose food and portion exist in the catalog (D1 has no FK to foods). */
export function knownItems(items: readonly PlanItemInput[], foods: FoodIndex): PlanItemInput[] {
  return items.filter((i) => {
    const food = foods.get(i.foodId);
    return Boolean(food && findPortion(food, i.portionId));
  });
}

/** Items that fit the profile: the person's meals and only foods they can eat. */
export function itemsForProfile(
  items: readonly PlanItemInput[],
  profile: Pick<Profile, "meals" | "diet" | "allergies">,
  foods: FoodIndex,
): PlanItemInput[] {
  const restrictions = restrictionsOf(profile);
  return knownItems(items, foods).filter((i) => {
    const food = foods.get(i.foodId);
    return food !== undefined && profile.meals.includes(i.meal) && isAllowed(food, restrictions);
  });
}

export async function loadDayState(db: Db, userId: string): Promise<DayState> {
  // One round trip: the plan with its items (a plan with no items comes back as one row with nulls)
  const rows = await db
    .select({ plan: { id: dayPlans.id, revision: dayPlans.revision }, item: planItems })
    .from(dayPlans)
    .leftJoin(planItems, eq(planItems.planId, dayPlans.id))
    .where(and(eq(dayPlans.userId, userId), eq(dayPlans.name, DEFAULT_PLAN_NAME)))
    .orderBy(asc(planItems.position));
  const plan = rows[0]?.plan;
  if (!plan) return { planId: crypto.randomUUID(), items: [], revision: 0 };
  return {
    planId: plan.id,
    revision: plan.revision,
    items: rows.flatMap(({ item }) =>
      item
        ? [
            {
              id: item.id,
              meal: item.meal,
              foodId: item.foodId,
              portionId: item.portionId,
              count: item.portionCount,
            },
          ]
        : [],
    ),
  };
}

/** Only the plan's id (saving needs no items): undefined before the first save. */
async function loadPlanId(db: Db, userId: string): Promise<string | undefined> {
  const [plan] = await db
    .select({ id: dayPlans.id })
    .from(dayPlans)
    .where(and(eq(dayPlans.userId, userId), eq(dayPlans.name, DEFAULT_PLAN_NAME)));
  return plan?.id;
}

/** The profile and the day (preferences, tests). Pages that already have the profile use `loadDayState`. */
export async function loadDay(db: Db, userId: string): Promise<StoredDay> {
  const [[row], { items, revision }] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, userId)),
    loadDayState(db, userId),
  ]);
  return { profile: row ? toProfile(row) : null, items, revision };
}

/**
 * Replaces the whole day, on top of `base` (the plan and revision the new items were computed
 * from). Item ids are generated here, never taken from the client. If the stored revision is no
 * longer `base.revision`, the trigger aborts the batch and nothing is written.
 */
export function replaceItemsQueries(
  db: Db,
  userId: string,
  base: Pick<DayState, "planId" | "revision">,
  items: readonly PlanItemInput[],
  now: number,
): Queries {
  const revision = base.revision + 1;
  // A meal's recipe no longer applies once the meal is empty
  const mealsWithItems = [...new Set(items.map((i) => i.meal))];
  return [
    db
      .insert(dayPlans)
      .values({
        id: base.planId,
        userId,
        name: DEFAULT_PLAN_NAME,
        position: 0,
        updatedAt: now,
        revision,
      })
      .onConflictDoUpdate({
        target: [dayPlans.userId, dayPlans.name],
        set: { updatedAt: now, revision },
      }),
    mealsWithItems.length > 0
      ? db
          .delete(mealRecipes)
          .where(and(eq(mealRecipes.userId, userId), notInArray(mealRecipes.meal, mealsWithItems)))
      : db.delete(mealRecipes).where(eq(mealRecipes.userId, userId)),
    db.delete(planItems).where(eq(planItems.planId, base.planId)),
    ...items.map((item, position) =>
      db.insert(planItems).values({
        id: crypto.randomUUID(),
        planId: base.planId,
        meal: item.meal,
        foodId: item.foodId,
        portionId: item.portionId,
        portionCount: item.count,
        position,
      }),
    ),
  ];
}

/** The error the revision trigger raises (D1 and Drizzle wrap it, so the whole chain is checked). */
export function isRevisionConflict(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error; e = e.cause) {
    if (e.message.includes("day_revision_conflict")) return true;
  }
  return false;
}

/**
 * Runs a read-modify-write on the day: `change` reads the day, computes the new one and writes it;
 * when another write lands in between, it runs again on top of the latest day.
 */
export async function retryOnDayConflict<T>(change: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await change();
    } catch (err) {
      if (attempt >= MAX_WRITE_ATTEMPTS || !isRevisionConflict(err)) throw err;
    }
  }
}

/**
 * Saves the day from the "Today" screen, which calls it after each change. `baseRevision` is the
 * revision the screen's day is based on: if the day changed in the meantime (another tab or
 * device), nothing is written and the latest day comes back. Without a finished profile nothing is
 * saved; items outside the person's meals or restrictions are left out.
 */
export async function saveDayItems(
  db: Db,
  userId: string,
  items: readonly PlanItemInput[],
  foods: FoodIndex,
  { baseRevision, now = Date.now() }: { baseRevision: number; now?: number },
): Promise<SaveDayOutcome | { status: "no_profile" }> {
  // In parallel: neither read depends on the other
  const [profile, planId] = await Promise.all([loadProfile(db, userId), loadPlanId(db, userId)]);
  if (!profile?.onboardedAt) return { status: "no_profile" };
  const base = { planId: planId ?? crypto.randomUUID(), revision: baseRevision };
  try {
    await db.batch(
      replaceItemsQueries(db, userId, base, itemsForProfile(items, profile, foods), now),
    );
  } catch (err) {
    if (!isRevisionConflict(err)) throw err;
    const latest = await loadDayState(db, userId);
    return { status: "conflict", items: latest.items, revision: latest.revision };
  }
  return { status: "saved", revision: baseRevision + 1 };
}

export type AddDayItemResult = "ok" | "no_profile" | "not_allowed";

/**
 * "Add to my day" from the catalog: adds a food to one of the person's meals (adding up portions if
 * it is already there). Foods outside the restrictions and meals the person doesn't have are refused.
 */
export async function addDayItem(
  db: Db,
  userId: string,
  item: NewItem,
  foods: FoodIndex,
  now = Date.now(),
): Promise<AddDayItemResult> {
  const profile = await loadProfile(db, userId);
  if (!profile?.onboardedAt) return "no_profile";
  const food = foods.get(item.foodId);
  if (
    !food ||
    food.role === "pantry" ||
    !findPortion(food, item.portionId) ||
    !profile.meals.includes(item.meal) ||
    !isAllowed(food, restrictionsOf(profile))
  )
    return "not_allowed";
  return retryOnDayConflict(async (): Promise<AddDayItemResult> => {
    const day = await loadDayState(db, userId);
    const next = addItem(day.items, item, crypto.randomUUID());
    await db.batch(
      replaceItemsQueries(db, userId, day, itemsForProfile(next, profile, foods), now),
    );
    return "ok";
  });
}

/* ------------------------------------------------------------ Recipe → day */

export type ApplyRecipeResult = "ok" | "no_profile" | "not_found" | "not_allowed";

/**
 * "Use in my lunch": that meal's foods become one serving of the recipe (without the pantry and only
 * what the person can eat); the meal is linked to the recipe.
 */
export async function applyRecipeToDay(
  db: Db,
  userId: string,
  recipeId: string,
  meal: Meal,
  foods: FoodIndex,
  now = Date.now(),
): Promise<ApplyRecipeResult> {
  return applyRecipesToDay(db, userId, [{ recipeId, meal }], foods, now);
}

/**
 * Several recipes at once (the whole day): each meal gets one serving of its recipe, in a single
 * write. Nothing changes if a recipe doesn't exist, a meal isn't the person's or a recipe has
 * nothing the person can eat.
 */
export async function applyRecipesToDay(
  db: Db,
  userId: string,
  pairs: readonly { recipeId: string; meal: Meal }[],
  foods: FoodIndex,
  now = Date.now(),
): Promise<ApplyRecipeResult> {
  const profile = await loadProfile(db, userId);
  if (!profile?.onboardedAt) return "no_profile";
  if (pairs.length === 0) return "not_allowed";
  if (pairs.some((p) => !profile.meals.includes(p.meal))) return "not_allowed";
  if (new Set(pairs.map((p) => p.meal)).size !== pairs.length) return "not_allowed";
  const ids = [...new Set(pairs.map((p) => p.recipeId))];
  const found = await db
    .select({ id: recipes.id, servings: recipes.servings })
    .from(recipes)
    .where(inArray(recipes.id, ids));
  if (found.length !== ids.length) return "not_found";
  const servingsOf = new Map(found.map((r) => [r.id, r.servings]));
  const ingredientRows = await db
    .select({
      recipeId: recipeIngredients.recipeId,
      foodId: recipeIngredients.foodId,
      grams: recipeIngredients.grams,
    })
    .from(recipeIngredients)
    .where(inArray(recipeIngredients.recipeId, ids))
    .orderBy(asc(recipeIngredients.recipeId), asc(recipeIngredients.position));
  const restrictions = restrictionsOf(profile);
  // Each meal's new items depend only on its recipe, not on the stored day
  const fromRecipes = new Map<Meal, NewItem[]>();
  for (const { recipeId, meal } of pairs) {
    const servings = servingsOf.get(recipeId);
    const items =
      servings === undefined
        ? []
        : recipeToItems(
            ingredientRows.filter((i) => i.recipeId === recipeId),
            servings,
            meal,
            foods,
            (food) => isAllowed(food, restrictions),
          );
    if (items.length === 0) return "not_allowed";
    fromRecipes.set(meal, items);
  }

  return retryOnDayConflict(async (): Promise<ApplyRecipeResult> => {
    const day = await loadDayState(db, userId);
    let next = day.items.filter((i) => !fromRecipes.has(i.meal));
    for (const items of fromRecipes.values()) {
      next = items.reduce((list, item) => addItem(list, item, crypto.randomUUID()), next);
    }
    await db.batch([
      ...replaceItemsQueries(db, userId, day, itemsForProfile(next, profile, foods), now),
      ...pairs.map(({ recipeId, meal }) =>
        db
          .insert(mealRecipes)
          .values({ userId, meal, recipeId, usedAt: now })
          .onConflictDoUpdate({
            target: [mealRecipes.userId, mealRecipes.meal],
            set: { recipeId, usedAt: now },
          }),
      ),
    ]);
    return "ok";
  });
}

/** The recipe used in each meal of the day (for "Today"). */
export async function loadMealRecipes(
  db: Db,
  userId: string,
): Promise<Partial<Record<Meal, { id: string; title: string }>>> {
  const rows = await db
    .select({ meal: mealRecipes.meal, id: recipes.id, title: recipes.title })
    .from(mealRecipes)
    .innerJoin(recipes, eq(recipes.id, mealRecipes.recipeId))
    .where(eq(mealRecipes.userId, userId));
  return Object.fromEntries(rows.map((r) => [r.meal, { id: r.id, title: r.title }]));
}
