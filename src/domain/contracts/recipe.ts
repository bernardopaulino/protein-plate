import { z } from "zod";
import { localeSchema, mealSchema, slugSchema } from "./common";

import { MEALS, type Meal } from "../meals";
import { EQUIPMENT, type Equipment } from "../preferences";
import { RECIPE_MAX_CHOSEN } from "../recipe-base";
import { MAX_MINUTES_OPTIONS, RECIPE_TARGET, RECIPE_TARGET_REQUEST_MAX } from "../recipe-options";

export { MAX_MINUTES_OPTIONS, type MaxMinutes, type RecipeErrorCode } from "../recipe-options";

const maxMinutesSchema = z.literal(MAX_MINUTES_OPTIONS);

/**
 * Equipment for this recipe (instead of the profile's). Empty = "Sem cozinhar": assembly only,
 * with foods that are eaten without preparation.
 */
const equipmentSchema = z
  .array(z.enum(EQUIPMENT))
  .max(EQUIPMENT.length)
  .refine((list) => new Set(list).size === list.length, "equipamento repetido");

/** Recipe request: closed fields only, no free text; requires login. */
export const recipeRequestSchema = z
  .object({
    /** Optional: what the person wants to use (the app fills in with foods they like). */
    foodIds: z
      .array(slugSchema)
      .max(RECIPE_MAX_CHOSEN)
      .refine((ids) => new Set(ids).size === ids.length, "alimentos repetidos"),
    /** One of the person's meals; the meal target and the workout come from the profile. */
    meal: mealSchema,
    maxMinutes: maxMinutesSchema,
    servings: z.number().int().min(1).max(4),
    locale: localeSchema,
    /** "Gerar outra": 1 to 3 (each variant has its own cache entry). */
    variant: z.number().int().min(1).max(3).default(1),
    /** Optional: a chosen protein per serving (otherwise, the profile's meal target). */
    targetProteinG: z
      .number()
      .int()
      .min(RECIPE_TARGET.min)
      .max(RECIPE_TARGET_REQUEST_MAX)
      .optional(),
    /** Optional: equipment for this recipe (otherwise, the profile's). */
    equipment: equipmentSchema.optional(),
  })
  .strict();

export type RecipeRequest = z.infer<typeof recipeRequestSchema>;

export {
  recipeResponseSchema,
  type RecipeDayResponse,
  type RecipeResponse,
} from "./recipe-response";

/**
 * Full day (`POST /api/v1/recipes/day`): one recipe per meal of the person, each with that meal's
 * target and foods. Targets and the workout come from the profile and the foods from the stored
 * day; the request only picks the time, the servings and, optionally, the equipment and the meals
 * (all of them by default).
 */
export const recipeDayRequestSchema = z
  .object({
    maxMinutes: maxMinutesSchema,
    servings: z.number().int().min(1).max(4),
    locale: localeSchema,
    equipment: equipmentSchema.optional(),
    /** Optional: only these meals (the others already have their recipe). */
    meals: z
      .array(mealSchema)
      .min(1)
      .max(MEALS.length)
      .refine((list) => new Set(list).size === list.length, "refeições repetidas")
      .optional(),
  })
  .strict();

export type RecipeDayRequest = z.infer<typeof recipeDayRequestSchema>;

/** One of the person's recipes, as a line of a list shows it. */
export interface RecipeCard {
  id: string;
  title: string;
  meal: Meal;
  prepMinutes: number;
  proteinPerServingG: number;
  /** The image of its plate; null = an empty plate. */
  image: string | null;
  saved: boolean;
}

/** The recipe a meal has in place of its foods, with what "Gerar outra" repeats. */
export interface MealRecipe extends Omit<RecipeCard, "saved"> {
  /** Per serving; only shown with "Calorias" on. */
  kcal: number;
  servings: number;
  variant: number;
  /** The protein the person asked for; null = the meal's goal. */
  customTargetG: number | null;
  equipment: Equipment[] | null;
}

/**
 * A stored recipe as the pages show it: the D1 row (immutable, ownerless) with the ingredients in
 * order. Protein per serving was computed by the app, never by the model.
 */
export interface StoredRecipe {
  id: string;
  title: string;
  summary: string;
  meal: Meal;
  postWorkout: boolean;
  servings: number;
  /** "Gerar outra": 1 to 3 */
  variant: number;
  prepMinutes: number;
  steps: string[];
  proteinPerServingG: number;
  mealTargetG: number;
  customTarget: boolean;
  /** Empty = no cooking; null in recipes older than migration 0005 */
  equipment: Equipment[] | null;
  ingredients: { foodId: string; grams: number }[];
}

/** Recipe text limits (the model's schema uses the same ones). */
export const RECIPE_LIMITS = {
  title: 60,
  summary: 140,
  ingredientsMin: 2,
  ingredientsMax: 10,
  stepsMin: 2,
  stepsMax: 8,
  step: 240,
  proteinPerServing: { min: 1, max: 120 },
} as const;
