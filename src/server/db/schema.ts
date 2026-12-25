import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { Allergen, Category, Ease, Processing, Role, WeightBasis } from "@/domain/food";
import type { Intensity } from "@/domain/goal";
import type { RecipeErrorCode } from "@/domain/contracts/recipe";
import type { Meal } from "@/domain/meals";
import type { Diet, Equipment } from "@/domain/preferences";
import { user } from "./auth-schema";

// Dates as epoch ms (integer), booleans as integer, JSON as text validated with Zod on read.
// snake_case in the database, camelCase in TypeScript.

/* ---------------------------------------------------------------- Foods (only the seed writes) */

export const foods = sqliteTable(
  "foods",
  {
    id: text("id").primaryKey(),
    namePt: text("name_pt").notNull(),
    nameEn: text("name_en").notNull(),
    category: text("category").$type<Category>().notNull(),
    role: text("role").$type<Role>().notNull(),
    proteinPer100g: real("protein_per_100g").notNull(),
    kcalPer100g: real("kcal_per_100g").notNull(),
    carbsPer100g: real("carbs_per_100g").notNull(),
    fatPer100g: real("fat_per_100g").notNull(),
    weightBasis: text("weight_basis").$type<WeightBasis>().notNull(),
    processing: text("processing").$type<Processing>().notNull(),
    ease: integer("ease").$type<Ease>().notNull(),
    exampleRank: integer("example_rank").notNull(),
    tcaCode: text("tca_code").notNull(),
    ideasPt: text("ideas_pt", { mode: "json" }).$type<string[]>().notNull(),
    ideasEn: text("ideas_en", { mode: "json" }).$type<string[]>().notNull(),
    dataVersion: integer("data_version").notNull(),
  },
  (t) => [index("foods_role_category_idx").on(t.role, t.category)],
);

export const foodPortions = sqliteTable(
  "food_portions",
  {
    id: text("id").primaryKey(),
    foodId: text("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "cascade" }),
    labelPt: text("label_pt").notNull(),
    labelEn: text("label_en").notNull(),
    grams: real("grams").notNull(),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    index("food_portions_food_idx").on(t.foodId),
    // Only one default portion per food
    uniqueIndex("food_portions_one_default_idx")
      .on(t.foodId)
      .where(sql`${t.isDefault} = 1`),
  ],
);

export const foodMoments = sqliteTable(
  "food_moments",
  {
    foodId: text("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "cascade" }),
    moment: text("moment").$type<Meal>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.foodId, t.moment] })],
);

/* ---------------------------------------------------------------- Account and preferences */

export const profiles = sqliteTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  dailyTargetG: integer("daily_target_g").notNull(),
  intensity: text("intensity").$type<Intensity>().notNull(),
  /** Weight (kg) used to compute the target; only with health-data consent (migration 0002). */
  weightKg: real("weight_kg"),
  /** Target entered by hand (no weight). */
  manualTarget: integer("manual_target", { mode: "boolean" }).notNull().default(false),
  meals: text("meals", { mode: "json" }).$type<Meal[]>().notNull(),
  preWorkoutMeal: text("pre_workout_meal").$type<Meal>(),
  postWorkoutMeal: text("post_workout_meal").$type<Meal>(),
  diet: text("diet").$type<Diet>().notNull().default("omnivore"),
  /** Excluded allergens (health data: only with explicit consent). */
  allergies: text("allergies", { mode: "json" })
    .$type<Allergen[]>()
    .notNull()
    .default(sql`'[]'`),
  /** Foods the user likes and has day to day (catalog ids). */
  likedFoods: text("liked_foods", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  equipment: text("equipment", { mode: "json" })
    .$type<Equipment[]>()
    .notNull()
    .default(sql`'["stove","microwave"]'`),
  cookMinutes: integer("cook_minutes").notNull().default(20),
  /** Show calories on "Refeições" (information only; off by default). */
  showKcal: integer("show_kcal", { mode: "boolean" }).notNull().default(false),
  locale: text("locale").$type<"pt" | "en">().notNull().default("pt"),
  consentVersion: integer("consent_version"),
  consentedAt: integer("consented_at"),
  /** Explicit consent to store weight and allergies (GDPR, art. 9). */
  healthConsentAt: integer("health_consent_at"),
  /** Welcome form completed (without it, the app asks for it before anything else). */
  onboardedAt: integer("onboarded_at"),
  lastImportId: text("last_import_id"),
  updatedAt: integer("updated_at").notNull(),
});

export const dayPlans = sqliteTable(
  "day_plans",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
    // Optimistic concurrency: every write moves it forward by exactly one. The trigger in migration
    // 0008 aborts a write based on an older revision (another tab or device saved in between).
    revision: integer("revision").notNull().default(0),
  },
  (t) => [unique("day_plans_user_name_unique").on(t.userId, t.name)],
);

// food_id and portion_id without a foreign key: the seed rewrites the catalog, and a removed food
// must not delete anyone's day (the app ignores items that no longer exist).
export const planItems = sqliteTable(
  "plan_items",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => dayPlans.id, { onDelete: "cascade" }),
    meal: text("meal").$type<Meal>().notNull(),
    foodId: text("food_id").notNull(),
    portionId: text("portion_id").notNull(),
    portionCount: real("portion_count").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [
    index("plan_items_plan_idx").on(t.planId, t.position),
    check(
      "plan_items_portion_count_check",
      sql`${t.portionCount} >= 0.5 AND ${t.portionCount} <= 4 AND ${t.portionCount} * 2 = CAST(${t.portionCount} * 2 AS INTEGER)`,
    ),
  ],
);

/* ---------------------------------------------------------------- Recipes (immutable, unowned) */

export const recipes = sqliteTable(
  "recipes",
  {
    id: text("id").primaryKey(),
    cacheKey: text("cache_key").notNull().unique(),
    locale: text("locale").$type<"pt" | "en">().notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    meal: text("meal").$type<Meal>().notNull(),
    postWorkout: integer("post_workout", { mode: "boolean" }).notNull(),
    /** Generated for the pre-workout meal; null in recipes older than 0006 (outside the library) */
    preWorkout: integer("pre_workout", { mode: "boolean" }),
    /**
     * Rescaled copy of a library recipe (migration 0006): the original's id. Copies never become
     * candidates again; null = generated by the model or pre-generated.
     */
    sourceRecipeId: text("source_recipe_id"),
    servings: integer("servings").notNull(),
    /** "Gerar outra": 1 to 3 (part of the cache_key) */
    variant: integer("variant").notNull().default(1),
    prepMinutes: integer("prep_minutes").notNull(),
    steps: text("steps", { mode: "json" }).$type<string[]>().notNull(),
    proteinPerServingG: real("protein_per_serving_g").notNull(),
    mealTargetG: real("meal_target_g").notNull(),
    /** Protein per serving was chosen by the user (mealTargetG is that value), migration 0005 */
    customTarget: integer("custom_target", { mode: "boolean" }).notNull().default(false),
    /** Equipment used (empty = no cooking); null in recipes older than 0005 */
    equipment: text("equipment", { mode: "json" }).$type<Equipment[]>(),
    model: text("model").notNull(),
    promptVersion: integer("prompt_version").notNull(),
    foodDataVersion: integer("food_data_version").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("recipes_created_idx").on(t.createdAt),
    index("recipes_library_idx").on(t.locale, t.meal, t.foodDataVersion),
  ],
);

export const recipeIngredients = sqliteTable(
  "recipe_ingredients",
  {
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    foodId: text("food_id").notNull(),
    grams: real("grams").notNull(),
  },
  (t) => [primaryKey({ columns: [t.recipeId, t.position] })],
);

export const savedRecipes = sqliteTable(
  "saved_recipes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    savedAt: integer("saved_at").notNull(),
    /** No longer used (only "Guardar" is left); stays for the previous version and the export. */
    favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.recipeId] }),
    index("saved_recipes_user_idx").on(t.userId, t.savedAt),
  ],
);

/** History: the recipes the user generated (including cached ones), to find them later. */
export const userRecipes = sqliteTable(
  "user_recipes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.recipeId] }),
    index("user_recipes_user_idx").on(t.userId, t.createdAt),
  ],
);

/**
 * "Comi isto hoje": one row per person and local date, with a snapshot of the day as it was. No
 * longer written or shown (the "Refeições" screen has no days); stays for the previous version and
 * the export.
 */
export const dayLogs = sqliteTable(
  "day_logs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The person's local date, YYYY-MM-DD. */
    date: text("date").notNull(),
    proteinG: real("protein_g").notNull(),
    /** The daily target on that date (it may change later). */
    targetG: integer("target_g").notNull(),
    itemsJson: text("items_json").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
);

/** The recipe a meal has in place of its foods (which stay as they were): at most one per meal. */
export const mealRecipes = sqliteTable(
  "meal_recipes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    meal: text("meal").$type<Meal>().notNull(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    usedAt: integer("used_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.meal] })],
);

/* ---------------------------------------------------------------- Full-day jobs */

/**
 * A "Receitas para o dia todo" request (migration 0009): the model calls run after the response, and the
 * browser polls the job. Kept one day (the cron deletes older ones).
 */
export const recipeJobs = sqliteTable(
  "recipe_jobs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("recipe_jobs_created_idx").on(t.createdAt)],
);

/** One row per meal of a job: each one is written on its own as it settles (no shared JSON). */
export const recipeJobMeals = sqliteTable(
  "recipe_job_meals",
  {
    jobId: text("job_id")
      .notNull()
      .references(() => recipeJobs.id, { onDelete: "cascade" }),
    meal: text("meal").$type<Meal>().notNull(),
    position: integer("position").notNull(),
    status: text("status").$type<"pending" | "ok" | "failed">().notNull(),
    /** No foreign key: a recipe is never deleted while its job (one day) is alive. */
    recipeId: text("recipe_id"),
    code: text("code").$type<RecipeErrorCode>(),
  },
  (t) => [primaryKey({ columns: [t.jobId, t.meal] })],
);

/* ---------------------------------------------------------------- Quotas */

/**
 * Daily counters (new recipes per key). `key_hash`: HMAC of the IP with a daily key, or
 * `user:<id>`/`global`.
 */
export const usageCounters = sqliteTable(
  "usage_counters",
  {
    keyHash: text("key_hash").notNull(),
    /** YYYY-MM-DD (UTC) */
    day: text("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.keyHash, t.day] }), index("usage_counters_day_idx").on(t.day)],
);

/* ---------------------------------------------------------------- Operations (backoffice) */

/**
 * Daily ops counters (migration 0004): only `OPS_METRICS` names (src/domain/ops-metrics.ts) and
 * daily totals, no personal data. The cron deletes them after 90 days.
 */
export const opsCounters = sqliteTable(
  "ops_counters",
  {
    /** YYYY-MM-DD (UTC) */
    day: text("day").notNull(),
    /** e.g. "recipes.ok.new", "auth.429" */
    metric: text("metric").notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.metric] })],
);
