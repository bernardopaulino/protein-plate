import { and, asc, eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { SaveDayOutcome } from "@/domain/contracts/account";
import type { PlanItemInput } from "@/domain/contracts/plan";
import { findPortion, type FoodIndex } from "@/domain/food";
import { addItem, changedMeals, type NewItem } from "@/domain/plan";
import { isAllowed } from "@/domain/preferences";
import type { Db } from "../db/client-core";
import { dayPlans, mealRecipes, planItems, profiles } from "../db/schema";
import { loadProfile, restrictionsOf, toProfile, type Profile } from "./profile";

/*
 * The foods of the person's meals: loading, saving and adding. Item ids are always generated here.
 * A recipe made for a meal is kept apart (meal-recipes.ts) and goes when that meal's foods change.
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

/** The profile and the day (preferences, tests). Pages that already have the profile use `loadDayState`. */
export async function loadDay(db: Db, userId: string): Promise<StoredDay> {
  const [[row], { items, revision }] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, userId)),
    loadDayState(db, userId),
  ]);
  return { profile: row ? toProfile(row) : null, items, revision };
}

/**
 * Replaces the whole day, on top of `base` (the stored day the new items were computed from). Item
 * ids are generated here, never taken from the client. If the stored revision is no longer
 * `base.revision`, the trigger aborts the batch and nothing is written.
 */
export function replaceItemsQueries(
  db: Db,
  userId: string,
  base: DayState,
  items: readonly PlanItemInput[],
  now: number,
): Queries {
  const revision = base.revision + 1;
  // A meal whose foods change goes back to its foods: its recipe was made for the others
  const changed = changedMeals(base.items, items);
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
    ...(changed.length > 0
      ? [
          db
            .delete(mealRecipes)
            .where(and(eq(mealRecipes.userId, userId), inArray(mealRecipes.meal, changed))),
        ]
      : []),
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
 * Saves the day from the "Refeições" screen, which calls it after each change. `baseRevision` is the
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
  const [profile, stored] = await Promise.all([loadProfile(db, userId), loadDayState(db, userId)]);
  if (!profile?.onboardedAt) return { status: "no_profile" };
  const base = { ...stored, revision: baseRevision };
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
 * Adding from the catalog: a food goes into one of the person's meals (adding up portions if it is
 * already there). Foods outside the restrictions and meals the person doesn't have are refused.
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
