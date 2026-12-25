import { isId, jsonStrings, type AdminDb, type SqlValue } from "./db";
import { ACTIVITY } from "./usage";
import { REAL_USERS } from "./real-users";

/**
 * Accounts, one by one: the searchable list and each person's detail page. Queries here never
 * request the profiles' `weight_kg` or `allergies` columns (health data), nor `intensity` (with the
 * goal, it would give away the weight), nor the sessions' IP or user agent: what isn't read can't
 * show up (privacy.ts; the tests check it in the HTML).
 */

export const USERS_PAGE_SIZE = 25;
/** The detail page shows at most this many saved recipes (the most recent). */
export const SAVED_LIMIT = 50;

/** The detail page shows at most this many requested recipes (the most recent). */
export const HISTORY_LIMIT = 20;

export const USER_SORTS = ["recentes", "antigas", "atividade", "receitas"] as const;
export type UserSort = (typeof USER_SORTS)[number];

/** The search text, cleaned and short; empty: no filter. */
export function cleanQuery(value: string | undefined): string {
  const text = (value ?? "").trim().replace(/\s+/g, " ");
  const encoder = new TextEncoder();
  let out = "";
  let bytes = 2; // the two surrounding %
  for (const char of text) {
    const size = encoder.encode(escapeLike(char)).length;
    if (bytes + size > LIKE_MAX_BYTES) break;
    out += char;
    bytes += size;
  }
  return out.trimEnd();
}

/**
 * D1 rejects a LIKE pattern longer than 50 bytes ("LIKE or GLOB pattern too complex"), and each
 * search row uses one: the search text is capped around there (48 unaccented letters).
 */
export const LIKE_MAX_BYTES = 50;
export const QUERY_MAX_CHARS = LIKE_MAX_BYTES - 2;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/** A LIKE pattern that matches the text literally (%, _ and \ are no longer special). */
export function likePattern(text: string): string {
  return `%${escapeLike(text)}%`;
}

/** A valid page number (any other text falls back to the first). */
export function parsePage(value: string | undefined): number {
  if (!value || !/^\d{1,6}$/.test(value)) return 1;
  return Math.max(1, Number(value));
}

export interface UserListParams {
  q: string;
  sort: UserSort;
  page: number;
}

export interface UserListItem {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  providers: string[];
  onboardedAt: number | null;
  savedRecipes: number;
  /** Requested recipes (new or cached). */
  requestedRecipes: number;
  /** The last thing done in the app (usage.ts: ACTIVITY), or null. */
  lastActiveAt: number | null;
}

export interface UserList {
  total: number;
  page: number;
  pages: number;
  items: UserListItem[];
}

/** The search: part of the name or email, or the exact ID. */
function searchFilter(q: string): { where: string; params: SqlValue[] } {
  if (q === "") return { where: "1 = 1", params: [] };
  const pattern = likePattern(q);
  return {
    where: `(u.email like ? escape '\\' or u.name like ? escape '\\' or u.id = ?)`,
    params: [pattern, pattern, q],
  };
}

const ORDER: Record<UserSort, string> = {
  recentes: "u.created_at desc, u.id",
  antigas: "u.created_at asc, u.id",
  atividade: "coalesce(last_active, 0) desc, u.created_at desc, u.id",
  receitas: "requested desc, saved desc, u.created_at desc, u.id",
};

export async function listUsers(db: AdminDb, { q, sort, page }: UserListParams): Promise<UserList> {
  const { where, params } = searchFilter(q);
  const counted = await db.first<{ n: number }>(
    `select count(*) as n from ${REAL_USERS} u where ${where}`,
    ...params,
  );
  const total = Number(counted?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const rows = await db.all<{
    id: string;
    name: string;
    email: string;
    created_at: number;
    providers: string | null;
    onboarded_at: number | null;
    saved: number;
    requested: number;
    last_active: number | null;
  }>(
    `select u.id as id, u.name as name, u.email as email, u.created_at as created_at,
      (select group_concat(a.provider_id) from account a where a.user_id = u.id) as providers,
      p.onboarded_at as onboarded_at,
      (select count(*) from saved_recipes s where s.user_id = u.id) as saved,
      (select count(*) from user_recipes h where h.user_id = u.id) as requested,
      (select max(a.at) from ${ACTIVITY} a where a.user_id = u.id) as last_active
    from ${REAL_USERS} u
    left join profiles p on p.user_id = u.id
    where ${where}
    order by ${ORDER[sort]}
    limit ? offset ?`,
    ...params,
    USERS_PAGE_SIZE,
    (current - 1) * USERS_PAGE_SIZE,
  );
  return {
    total,
    page: current,
    pages,
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      createdAt: Number(r.created_at),
      providers: r.providers ? [...new Set(r.providers.split(","))].sort() : [],
      onboardedAt: r.onboarded_at === null ? null : Number(r.onboarded_at),
      savedRecipes: Number(r.saved ?? 0),
      requestedRecipes: Number(r.requested ?? 0),
      lastActiveAt: r.last_active === null ? null : Number(r.last_active),
    })),
  };
}

/** The detail page's preferences: without weight, allergies or intensity (see the top). */
export interface UserProfile {
  dailyTargetG: number;
  meals: string[];
  preWorkoutMeal: string | null;
  postWorkoutMeal: string | null;
  diet: string;
  equipment: string[];
  cookMinutes: number;
  likedFoods: string[];
  locale: string;
  consentVersion: number | null;
  consentedAt: number | null;
  /** Only the date of the health-data consent: never the data. */
  healthConsentAt: number | null;
  onboardedAt: number | null;
  updatedAt: number;
}

export interface SavedRecipe {
  id: string;
  title: string;
  meal: string;
  proteinPerServingG: number;
  savedAt: number;
}

/** A requested recipe (the person's "Recentes" history). */
export interface RequestedRecipe {
  id: string;
  title: string;
  meal: string;
  proteinPerServingG: number;
  requestedAt: number;
}

/** A food from the person's saved day. */
export interface DayItem {
  meal: string;
  foodId: string;
  portionId: string;
  count: number;
}

/** The recipe a meal has in place of its foods (one serving counts as the meal's protein). */
export interface MealRecipe {
  meal: string;
  recipeId: string;
  title: string;
  proteinPerServingG: number;
  usedAt: number;
}

export interface UserDetail {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  providers: { id: string; createdAt: number }[];
  /** Sessions still valid and the latest one (the sign-in date; sessions don't store the IP). */
  sessions: { active: number; lastCreatedAt: number | null; lastSeenAt: number | null };
  /** null: the account has no profile yet (never saved anything). */
  profile: UserProfile | null;
  saved: SavedRecipe[];
  savedTotal: number;
  /** The saved day's foods (what deleting removes). */
  planItems: number;
  /** The saved day, in meal and food order. */
  dayItems: DayItem[];
  /** The day's last change (null: no saved day). */
  dayUpdatedAt: number | null;
  mealRecipes: MealRecipe[];
  history: RequestedRecipe[];
  historyTotal: number;
  /** The last thing done in the app (usage.ts: ACTIVITY), or null. */
  lastActiveAt: number | null;
}

export async function userDetail(db: AdminDb, id: string, now: number): Promise<UserDetail | null> {
  if (!isId(id)) return null;
  const account = await db.first<{ id: string; name: string; email: string; created_at: number }>(
    `select id, name, email, created_at from "user" where id = ?`,
    id,
  );
  if (!account) return null;
  const [providers, sessions, profile, saved, counts, day, mealRecipes, history] =
    await Promise.all([
      db.all<{ provider_id: string; created_at: number }>(
        "select provider_id, created_at from account where user_id = ? order by created_at",
        id,
      ),
      db.first<{ n: number; last_created: number | null; last_seen: number | null }>(
        `select count(*) as n, max(created_at) as last_created, max(updated_at) as last_seen
      from session where user_id = ? and expires_at > ?`,
        id,
        now,
      ),
      // Columns one by one: never weight_kg, allergies or intensity
      db.first<{
        daily_target_g: number;
        meals: string;
        pre_workout_meal: string | null;
        post_workout_meal: string | null;
        diet: string;
        equipment: string;
        cook_minutes: number;
        liked_foods: string;
        locale: string;
        consent_version: number | null;
        consented_at: number | null;
        health_consent_at: number | null;
        onboarded_at: number | null;
        updated_at: number;
      }>(
        `select daily_target_g, meals, pre_workout_meal, post_workout_meal, diet, equipment,
        cook_minutes, liked_foods, locale, consent_version, consented_at, health_consent_at,
        onboarded_at, updated_at
      from profiles where user_id = ?`,
        id,
      ),
      db.all<{
        id: string;
        title: string;
        meal: string;
        protein_per_serving_g: number;
        saved_at: number;
      }>(
        `select r.id as id, r.title as title, r.meal as meal,
        r.protein_per_serving_g as protein_per_serving_g, s.saved_at as saved_at
      from saved_recipes s join recipes r on r.id = s.recipe_id
      where s.user_id = ?
      order by s.saved_at desc
      limit ?`,
        id,
        SAVED_LIMIT,
      ),
      db.first<{
        saved: number;
        items: number;
        history: number;
        day_updated: number | null;
        last_active: number | null;
      }>(
        `select (select count(*) from saved_recipes where user_id = ?) as saved,
        (select count(*) from plan_items i join day_plans d on d.id = i.plan_id
          where d.user_id = ?) as items,
        (select count(*) from user_recipes where user_id = ?) as history,
        (select max(updated_at) from day_plans where user_id = ?) as day_updated,
        (select max(a.at) from ${ACTIVITY} a where a.user_id = ?) as last_active`,
        id,
        id,
        id,
        id,
        id,
      ),
      db.all<{ meal: string; food_id: string; portion_id: string; portion_count: number }>(
        `select i.meal as meal, i.food_id as food_id, i.portion_id as portion_id,
        i.portion_count as portion_count
      from plan_items i join day_plans d on d.id = i.plan_id
      where d.user_id = ? order by d.position, i.position`,
        id,
      ),
      db.all<{
        meal: string;
        recipe_id: string;
        title: string;
        protein_per_serving_g: number;
        used_at: number;
      }>(
        `select m.meal as meal, m.recipe_id as recipe_id, r.title as title,
        r.protein_per_serving_g as protein_per_serving_g, m.used_at as used_at
      from meal_recipes m join recipes r on r.id = m.recipe_id where m.user_id = ?`,
        id,
      ),
      db.all<{
        id: string;
        title: string;
        meal: string;
        protein_per_serving_g: number;
        created_at: number;
      }>(
        `select r.id as id, r.title as title, r.meal as meal,
        r.protein_per_serving_g as protein_per_serving_g, h.created_at as created_at
      from user_recipes h join recipes r on r.id = h.recipe_id
      where h.user_id = ? order by h.created_at desc limit ?`,
        id,
        HISTORY_LIMIT,
      ),
    ]);
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    createdAt: Number(account.created_at),
    providers: providers.map((p) => ({ id: p.provider_id, createdAt: Number(p.created_at) })),
    sessions: {
      active: Number(sessions?.n ?? 0),
      lastCreatedAt: sessions?.last_created == null ? null : Number(sessions.last_created),
      lastSeenAt: sessions?.last_seen == null ? null : Number(sessions.last_seen),
    },
    profile: profile
      ? {
          dailyTargetG: Number(profile.daily_target_g),
          meals: jsonStrings(profile.meals),
          preWorkoutMeal: profile.pre_workout_meal,
          postWorkoutMeal: profile.post_workout_meal,
          diet: profile.diet,
          equipment: jsonStrings(profile.equipment),
          cookMinutes: Number(profile.cook_minutes),
          likedFoods: jsonStrings(profile.liked_foods),
          locale: profile.locale,
          consentVersion: profile.consent_version,
          consentedAt: profile.consented_at,
          healthConsentAt: profile.health_consent_at,
          onboardedAt: profile.onboarded_at,
          updatedAt: Number(profile.updated_at),
        }
      : null,
    saved: saved.map((s) => ({
      id: s.id,
      title: s.title,
      meal: s.meal,
      proteinPerServingG: Number(s.protein_per_serving_g),
      savedAt: Number(s.saved_at),
    })),
    savedTotal: Number(counts?.saved ?? 0),
    planItems: Number(counts?.items ?? 0),
    dayItems: day.map((i) => ({
      meal: i.meal,
      foodId: i.food_id,
      portionId: i.portion_id,
      count: Number(i.portion_count),
    })),
    dayUpdatedAt: counts?.day_updated == null ? null : Number(counts.day_updated),
    mealRecipes: mealRecipes.map((m) => ({
      meal: m.meal,
      recipeId: m.recipe_id,
      title: m.title,
      proteinPerServingG: Number(m.protein_per_serving_g),
      usedAt: Number(m.used_at),
    })),
    history: history.map((h) => ({
      id: h.id,
      title: h.title,
      meal: h.meal,
      proteinPerServingG: Number(h.protein_per_serving_g),
      requestedAt: Number(h.created_at),
    })),
    historyTotal: Number(counts?.history ?? 0),
    lastActiveAt: counts?.last_active == null ? null : Number(counts.last_active),
  };
}

/** For the actions: an account's email (to confirm deletion), or null if it doesn't exist. */
export async function accountEmail(db: AdminDb, id: string): Promise<string | null> {
  if (!isId(id)) return null;
  const row = await db.first<{ email: string }>(`select email from "user" where id = ?`, id);
  return row?.email ?? null;
}
