import { and, asc, eq, inArray, notInArray } from "drizzle-orm";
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
 * O dia da pessoa (o "Hoje"): os itens por refeição, guardar e acrescentar, e as receitas usadas
 * nas refeições. Os ids dos itens são sempre gerados aqui.
 */

/** v1 usa um só plano por pessoa. */
export const DEFAULT_PLAN_NAME = "hoje";

export interface StoredDay {
  profile: Profile | null;
  items: PlanItemInput[];
  updatedAt: number;
}

/** Só itens de alimentos e porções que existem no catálogo (a D1 não tem FK para foods). */
export function knownItems(items: readonly PlanItemInput[], foods: FoodIndex): PlanItemInput[] {
  return items.filter((i) => {
    const food = foods.get(i.foodId);
    return Boolean(food && findPortion(food, i.portionId));
  });
}

/** Itens que cabem no perfil: refeições escolhidas e só alimentos que a pessoa pode comer. */
export function itemsForProfile(
  items: readonly PlanItemInput[],
  profile: Pick<Profile, "meals" | "diet" | "allergies">,
  foods: FoodIndex,
): PlanItemInput[] {
  const restrictions = restrictionsOf(profile);
  return knownItems(items, foods).filter(
    (i) => profile.meals.includes(i.meal) && isAllowed(foods.get(i.foodId)!, restrictions),
  );
}

export async function loadItems(db: Db, userId: string) {
  const [plan] = await db
    .select()
    .from(dayPlans)
    .where(and(eq(dayPlans.userId, userId), eq(dayPlans.name, DEFAULT_PLAN_NAME)));
  const items = plan
    ? await db
        .select()
        .from(planItems)
        .where(eq(planItems.planId, plan.id))
        .orderBy(asc(planItems.position))
    : [];
  return {
    plan,
    items: items.map((i) => ({
      id: i.id,
      meal: i.meal,
      foodId: i.foodId,
      portionId: i.portionId,
      count: i.portionCount,
    })),
  };
}

/** Só os itens do dia (o perfil já vem do guarda da página). */
export async function loadDayItems(db: Db, userId: string): Promise<PlanItemInput[]> {
  return (await loadItems(db, userId)).items;
}

export async function loadDay(db: Db, userId: string): Promise<StoredDay> {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  const { plan, items } = await loadItems(db, userId);
  return {
    profile: row ? toProfile(row) : null,
    items,
    updatedAt: Math.max(row?.updatedAt ?? 0, plan?.updatedAt ?? 0),
  };
}

/** Substitui o dia por inteiro (os ids dos itens são gerados aqui, nunca vêm do cliente). */

export function replaceItemsQueries(
  db: Db,
  userId: string,
  planId: string,
  items: readonly PlanItemInput[],
  now: number,
) {
  // A receita de uma refeição deixa de valer quando a refeição fica vazia
  const mealsWithItems = [...new Set(items.map((i) => i.meal))];
  return [
    mealsWithItems.length > 0
      ? db
          .delete(mealRecipes)
          .where(and(eq(mealRecipes.userId, userId), notInArray(mealRecipes.meal, mealsWithItems)))
      : db.delete(mealRecipes).where(eq(mealRecipes.userId, userId)),
    db
      .insert(dayPlans)
      .values({ id: planId, userId, name: DEFAULT_PLAN_NAME, position: 0, updatedAt: now })
      .onConflictDoUpdate({ target: [dayPlans.userId, dayPlans.name], set: { updatedAt: now } }),
    db.delete(planItems).where(eq(planItems.planId, planId)),
    ...items.map((item, position) =>
      db.insert(planItems).values({
        id: crypto.randomUUID(),
        planId,
        meal: item.meal,
        foodId: item.foodId,
        portionId: item.portionId,
        portionCount: item.count,
        position,
      }),
    ),
  ];
}

export async function planIdFor(db: Db, userId: string): Promise<string> {
  const [existing] = await db
    .select({ id: dayPlans.id })
    .from(dayPlans)
    .where(and(eq(dayPlans.userId, userId), eq(dayPlans.name, DEFAULT_PLAN_NAME)));
  return existing?.id ?? crypto.randomUUID();
}

/**
 * Guarda o dia (o "Hoje" chama-o depois de cada mudança). Sem perfil concluído não guarda nada; os
 * itens fora das refeições ou das restrições da pessoa ficam de fora.
 */
export async function saveDayItems(
  db: Db,
  userId: string,
  items: readonly PlanItemInput[],
  foods: FoodIndex,
  now = Date.now(),
): Promise<boolean> {
  const profile = await loadProfile(db, userId);
  if (!profile?.onboardedAt) return false;
  const planId = await planIdFor(db, userId);
  await db.batch(
    replaceItemsQueries(db, userId, planId, itemsForProfile(items, profile, foods), now) as never,
  );
  return true;
}

export type AddDayItemResult = "ok" | "no_profile" | "not_allowed";

/**
 * "Adicionar ao meu dia" no catálogo: junta um alimento a uma refeição da pessoa (soma porções se
 * já lá estiver). Alimentos fora das restrições ou refeições que a pessoa não tem não entram.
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
  const { items } = await loadItems(db, userId);
  const next = addItem(items, item, crypto.randomUUID());
  const planId = await planIdFor(db, userId);
  await db.batch(
    replaceItemsQueries(db, userId, planId, itemsForProfile(next, profile, foods), now) as never,
  );
  return "ok";
}

/* ------------------------------------------------------------ Receita → dia */

export type ApplyRecipeResult = "ok" | "no_profile" | "not_found" | "not_allowed";

/**
 * "Usar no meu almoço": os alimentos dessa refeição passam a ser os de uma dose da receita (sem
 * a despensa e só o que a pessoa pode comer); a refeição fica ligada à receita.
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
 * Várias receitas de uma vez (o dia completo): cada refeição passa a ter uma dose da sua receita,
 * numa só escrita. Falha tudo se alguma receita não existir, se uma refeição não for da pessoa ou se
 * uma receita não tiver nada que a pessoa possa comer.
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

  const { items } = await loadItems(db, userId);
  const meals = new Set(pairs.map((p) => p.meal));
  let next = items.filter((i) => !meals.has(i.meal));
  for (const { recipeId, meal } of pairs) {
    const fromRecipe = recipeToItems(
      ingredientRows.filter((i) => i.recipeId === recipeId),
      servingsOf.get(recipeId)!,
      meal,
      foods,
      (food) => isAllowed(food, restrictions),
    );
    if (fromRecipe.length === 0) return "not_allowed";
    next = fromRecipe.reduce((list, item) => addItem(list, item, crypto.randomUUID()), next);
  }
  const planId = await planIdFor(db, userId);
  await db.batch([
    ...replaceItemsQueries(db, userId, planId, itemsForProfile(next, profile, foods), now),
    ...pairs.map(({ recipeId, meal }) =>
      db
        .insert(mealRecipes)
        .values({ userId, meal, recipeId, usedAt: now })
        .onConflictDoUpdate({
          target: [mealRecipes.userId, mealRecipes.meal],
          set: { recipeId, usedAt: now },
        }),
    ),
  ] as never);
  return "ok";
}

/** A receita usada em cada refeição do dia (para o "Hoje"). */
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
