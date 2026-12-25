import type { AdminDb } from "./db";
import { REAL_USERS } from "./real-users";
import { DAY_MS, dayOf, weekStartDay } from "../format";
import { estimatedCost } from "./pricing";

/**
 * The dashboard's numbers: only totals and per-group counts, never a row for a person. "The last 7
 * days" are the 7 × 24 h before the read; days and weeks (Monday to Sunday) are in UTC. Preferences
 * count only accounts that completed onboarding (before it, the profile has the defaults).
 * Allergies count only profiles with health-data consent and are shown with the threshold from
 * privacy.ts.
 */

/** Default weeks for the growth charts and days for the daily series (the current one included). */
export const WEEKS = 12;
export const DAYS = 30;

/** A count over the last 7 days and the 7 before (for the stats strip). */
export interface Window {
  recent: number;
  previous: number;
}

/** A window's two sums, in SQL: `recent` since `cut`, `previous` over the 7 days before. */
const windowColumns = (column: string) =>
  `coalesce(sum(case when ${column} >= ? then 1 else 0 end), 0) as recent,
  coalesce(sum(case when ${column} >= ? and ${column} < ? then 1 else 0 end), 0) as previous`;
const windowParams = (now: number) => [now - 7 * DAY_MS, now - 14 * DAY_MS, now - 7 * DAY_MS];
const toWindow = (row: { recent: number; previous: number } | null): Window => ({
  recent: Number(row?.recent ?? 0),
  previous: Number(row?.previous ?? 0),
});

/** The last `count` weeks (each Monday's day), oldest to current. */
export function lastWeeks(now: number, count = WEEKS): number[] {
  const current = weekStartDay(now);
  return Array.from({ length: count }, (_, i) => current - (count - 1 - i) * 7);
}

/** The last `count` days (since 1/1/1970, UTC), oldest to current. */
export function lastDays(now: number, count = DAYS): number[] {
  const current = dayOf(now);
  return Array.from({ length: count }, (_, i) => current - (count - 1 - i));
}

/** A series with zero in the intervals without rows. */
function series(keys: readonly number[], rows: readonly { k: number; n: number }[]): number[] {
  const byKey = new Map(rows.map((r) => [Number(r.k), Number(r.n)]));
  return keys.map((key) => byKey.get(key) ?? 0);
}

/** The week (the Monday's day) of an epoch-ms column, in SQL (integer division). */
const weekOf = (column: string) => `(${column} / 86400000) - ((${column} / 86400000 + 3) % 7)`;

export interface UsersMetrics {
  total: number;
  new7: number;
  new30: number;
  /** New accounts in the last 7 days and the 7 before. */
  created: Window;
  /** Accounts that completed onboarding. */
  onboarded: number;
  weeks: number[];
  createdPerWeek: number[];
}

export async function usersMetrics(
  db: AdminDb,
  now: number,
  weekCount: number = WEEKS,
): Promise<UsersMetrics> {
  const weeks = lastWeeks(now, weekCount);
  const since = (weeks[0] ?? 0) * DAY_MS;
  const [totals, onboarded, created, perWeek] = await Promise.all([
    db.first<{ total: number; new7: number | null; new30: number | null }>(
      `select count(*) as total,
        sum(case when created_at >= ? then 1 else 0 end) as new7,
        sum(case when created_at >= ? then 1 else 0 end) as new30
      from ${REAL_USERS}`,
      now - 7 * DAY_MS,
      now - 30 * DAY_MS,
    ),
    db.first<{ n: number }>(
      `select count(*) as n from profiles p join ${REAL_USERS} u on u.id = p.user_id
      where p.onboarded_at is not null`,
    ),
    db.first<{ recent: number; previous: number }>(
      `select ${windowColumns("created_at")} from ${REAL_USERS}`,
      ...windowParams(now),
    ),
    db.all<{ k: number; n: number }>(
      `select ${weekOf("created_at")} as k, count(*) as n from ${REAL_USERS}
      where created_at >= ? group by 1`,
      since,
    ),
  ]);
  return {
    total: Number(totals?.total ?? 0),
    new7: Number(totals?.new7 ?? 0),
    new30: Number(totals?.new30 ?? 0),
    created: toWindow(created),
    onboarded: Number(onboarded?.n ?? 0),
    weeks,
    createdPerWeek: series(weeks, perWeek),
  };
}

export interface ModelUsage {
  model: string;
  recipes: number;
  input: number;
  output: number;
  /** Recipes without stored tokens (generated before tokens were stored, or no model response). */
  missing: number;
  /** null if the model has no price (pricing.ts). */
  cost: number | null;
}

export interface TokenWindow {
  recipes: number;
  input: number;
  output: number;
  /** The cost of the priced models. */
  cost: number;
  byModel: ModelUsage[];
}

export interface RecipesMetrics {
  total: number;
  today: number;
  d7: number;
  d30: number;
  /** New recipes in the last 7 days and the 7 before. */
  created: Window;
  weeks: number[];
  perWeek: number[];
  saved: number;
  saved7: number;
  /** People with at least one saved recipe. */
  savers: number;
  last30: TokenWindow;
  allTime: TokenWindow;
}

function tokenWindow(rows: readonly ModelUsage[]): TokenWindow {
  const byModel = rows.filter((r) => r.recipes > 0).sort((a, b) => b.recipes - a.recipes);
  return {
    recipes: byModel.reduce((sum, r) => sum + r.recipes, 0),
    input: byModel.reduce((sum, r) => sum + r.input, 0),
    output: byModel.reduce((sum, r) => sum + r.output, 0),
    cost: byModel.reduce((sum, r) => sum + (r.cost ?? 0), 0),
    byModel,
  };
}

/**
 * Only original recipes (from the model or pre-generated): library copies (migration 0006) spent no
 * tokens and aren't new recipes.
 */
const ORIGINAL = "source_recipe_id is null";

export async function recipesMetrics(
  db: AdminDb,
  now: number,
  weekCount: number = WEEKS,
): Promise<RecipesMetrics> {
  const weeks = lastWeeks(now, weekCount);
  const todayStart = dayOf(now) * DAY_MS;
  const cut30 = now - 30 * DAY_MS;
  const [counts, created, perWeek, models, saved] = await Promise.all([
    db.first<{ total: number; today: number | null; d7: number | null; d30: number | null }>(
      `select count(*) as total,
        sum(case when created_at >= ? then 1 else 0 end) as today,
        sum(case when created_at >= ? then 1 else 0 end) as d7,
        sum(case when created_at >= ? then 1 else 0 end) as d30
      from recipes where ${ORIGINAL}`,
      todayStart,
      now - 7 * DAY_MS,
      cut30,
    ),
    db.first<{ recent: number; previous: number }>(
      `select ${windowColumns("created_at")} from recipes where ${ORIGINAL}`,
      ...windowParams(now),
    ),
    db.all<{ k: number; n: number }>(
      `select ${weekOf("created_at")} as k, count(*) as n from recipes where ${ORIGINAL} and created_at >= ? group by 1`,
      (weeks[0] ?? 0) * DAY_MS,
    ),
    db.all<{
      model: string;
      n: number;
      input: number;
      output: number;
      missing: number;
      n30: number;
      input30: number;
      output30: number;
      missing30: number;
    }>(
      `select model, count(*) as n,
        coalesce(sum(input_tokens), 0) as input,
        coalesce(sum(output_tokens), 0) as output,
        sum(case when input_tokens is null or output_tokens is null then 1 else 0 end) as missing,
        sum(case when created_at >= ? then 1 else 0 end) as n30,
        coalesce(sum(case when created_at >= ? then input_tokens end), 0) as input30,
        coalesce(sum(case when created_at >= ? then output_tokens end), 0) as output30,
        sum(case when created_at >= ? and (input_tokens is null or output_tokens is null)
          then 1 else 0 end) as missing30
      from recipes where ${ORIGINAL} group by model`,
      cut30,
      cut30,
      cut30,
      cut30,
    ),
    db.first<{ n: number; d7: number | null; savers: number }>(
      `select count(*) as n, sum(case when saved_at >= ? then 1 else 0 end) as d7,
        count(distinct user_id) as savers
      from saved_recipes`,
      now - 7 * DAY_MS,
    ),
  ]);
  const usage = (
    model: string,
    recipes: number,
    input: number,
    output: number,
    missing: number,
  ): ModelUsage => ({
    model,
    recipes,
    input,
    output,
    missing,
    cost: estimatedCost(model, input, output),
  });
  return {
    total: Number(counts?.total ?? 0),
    today: Number(counts?.today ?? 0),
    d7: Number(counts?.d7 ?? 0),
    d30: Number(counts?.d30 ?? 0),
    created: toWindow(created),
    weeks,
    perWeek: series(weeks, perWeek),
    saved: Number(saved?.n ?? 0),
    saved7: Number(saved?.d7 ?? 0),
    savers: Number(saved?.savers ?? 0),
    last30: tokenWindow(
      models.map((m) =>
        usage(m.model, Number(m.n30), Number(m.input30), Number(m.output30), Number(m.missing30)),
      ),
    ),
    allTime: tokenWindow(
      models.map((m) =>
        usage(m.model, Number(m.n), Number(m.input), Number(m.output), Number(m.missing)),
      ),
    ),
  };
}

/** A count per value (diet, number of meals, minutes, equipment). */
export interface Bucket {
  key: string;
  n: number;
}

export interface PreferencesMetrics {
  /** Accounts that completed onboarding (the base for every count here). */
  onboarded: number;
  diets: Bucket[];
  mealCounts: Bucket[];
  /** With a pre-workout meal, a post-workout meal, or either. */
  training: { any: number; pre: number; post: number };
  cookMinutes: Bucket[];
  equipment: Bucket[];
  /** With "Calorias" on in "Refeições" (information only). */
  showKcal: number;
}

const ONBOARDED = "p.onboarded_at is not null";

/** A JSON column, or an empty list if the text isn't JSON (json_each would fail). */
export const jsonList = (column: string) =>
  `(case when json_valid(${column}) then ${column} else '[]' end)`;

const buckets = (rows: readonly { k: string | number | null; n: number }[]): Bucket[] =>
  rows.filter((r) => r.k !== null).map((r) => ({ key: String(r.k), n: Number(r.n) }));

export async function preferencesMetrics(db: AdminDb): Promise<PreferencesMetrics> {
  const [base, diets, mealCounts, cook, equipment] = await Promise.all([
    db.first<{
      n: number;
      trains: number | null;
      pre: number | null;
      post: number | null;
      kcal: number | null;
    }>(
      `select count(*) as n,
        sum(case when p.pre_workout_meal is not null or p.post_workout_meal is not null
          then 1 else 0 end) as trains,
        sum(case when p.pre_workout_meal is not null then 1 else 0 end) as pre,
        sum(case when p.post_workout_meal is not null then 1 else 0 end) as post,
        sum(case when p.show_kcal = 1 then 1 else 0 end) as kcal
      from profiles p where ${ONBOARDED}`,
    ),
    db.all<{ k: string; n: number }>(
      `select p.diet as k, count(*) as n from profiles p where ${ONBOARDED} group by 1 order by 2 desc`,
    ),
    db.all<{ k: number; n: number }>(
      `select json_array_length(${jsonList("p.meals")}) as k, count(*) as n from profiles p
      where ${ONBOARDED} group by 1 order by 1`,
    ),
    db.all<{ k: number; n: number }>(
      `select p.cook_minutes as k, count(*) as n from profiles p where ${ONBOARDED} group by 1 order by 1`,
    ),
    db.all<{ k: string; n: number }>(
      `select e.value as k, count(distinct p.user_id) as n
      from profiles p, json_each(${jsonList("p.equipment")}) e
      where ${ONBOARDED} group by 1 order by 2 desc`,
    ),
  ]);
  return {
    onboarded: Number(base?.n ?? 0),
    diets: buckets(diets),
    mealCounts: buckets(mealCounts),
    training: {
      any: Number(base?.trains ?? 0),
      pre: Number(base?.pre ?? 0),
      post: Number(base?.post ?? 0),
    },
    cookMinutes: buckets(cook),
    equipment: buckets(equipment),
    showKcal: Number(base?.kcal ?? 0),
  };
}

/** How many foods appear in the dashboard lists. */
export const TOP_FOODS = 15;

export interface TopFoodsMetrics {
  /** People who picked at least one food. */
  choosers: number;
  liked: Bucket[];
  /** Recipes with each food. */
  inRecipes: Bucket[];
}

export async function topFoodsMetrics(db: AdminDb): Promise<TopFoodsMetrics> {
  const [choosers, liked, inRecipes] = await Promise.all([
    db.first<{ n: number }>(
      `select count(*) as n from profiles p
      where json_array_length(${jsonList("p.liked_foods")}) > 0`,
    ),
    db.all<{ k: string; n: number }>(
      `select j.value as k, count(distinct p.user_id) as n
      from profiles p, json_each(${jsonList("p.liked_foods")}) j
      group by 1 order by 2 desc, 1 limit ?`,
      TOP_FOODS,
    ),
    db.all<{ k: string; n: number }>(
      `select food_id as k, count(distinct recipe_id) as n from recipe_ingredients
      group by 1 order by 2 desc, 1 limit ?`,
      TOP_FOODS,
    ),
  ]);
  return {
    choosers: Number(choosers?.n ?? 0),
    liked: buckets(liked),
    inRecipes: buckets(inRecipes),
  };
}

export interface HealthMetrics {
  /** Profiles with health-data consent. */
  consented: number;
  /** Of those, with at least one allergy. */
  withAllergies: number;
  /** People per allergen (only to be shown with the threshold from privacy.ts). */
  byAllergen: Map<string, number>;
}

/** Counts only: never a row for a person (the threshold of 5 applies when displaying). */
export async function healthMetrics(db: AdminDb): Promise<HealthMetrics> {
  const [base, byAllergen] = await Promise.all([
    db.first<{ n: number; allergic: number | null }>(
      `select count(*) as n,
        sum(case when json_array_length(${jsonList("p.allergies")}) > 0 then 1 else 0 end)
          as allergic
      from profiles p where p.health_consent_at is not null`,
    ),
    db.all<{ k: string; n: number }>(
      `select a.value as k, count(distinct p.user_id) as n
      from profiles p, json_each(${jsonList("p.allergies")}) a
      where p.health_consent_at is not null group by 1`,
    ),
  ]);
  return {
    consented: Number(base?.n ?? 0),
    withAllergies: Number(base?.allergic ?? 0),
    byAllergen: new Map(byAllergen.map((r) => [String(r.k), Number(r.n)])),
  };
}

/** How many recipes appear in the dashboard's short lists. */
export const SHORT_LIST = 5;

export interface TopRecipe {
  id: string;
  title: string;
  meal: string;
  n: number;
}

export interface TopRecipesMetrics {
  /** The most saved (by number of people). */
  saved: TopRecipe[];
  /** The most used in a meal, in place of its foods (one per meal and per person). */
  inDay: TopRecipe[];
}

export async function topRecipesMetrics(db: AdminDb): Promise<TopRecipesMetrics> {
  const top = (table: string) =>
    db.all<{ id: string; title: string; meal: string; n: number }>(
      `select r.id as id, r.title as title, r.meal as meal, count(distinct t.user_id) as n
      from ${table} t join recipes r on r.id = t.recipe_id
      group by r.id order by n desc, r.created_at desc limit ?`,
      SHORT_LIST,
    );
  const [saved, inDay] = await Promise.all([top("saved_recipes"), top("meal_recipes")]);
  const items = (rows: typeof saved): TopRecipe[] =>
    rows.map((r) => ({ id: r.id, title: r.title, meal: r.meal, n: Number(r.n) }));
  return { saved: items(saved), inDay: items(inDay) };
}
