import { z } from "zod";
import { MAX_MINUTES_OPTIONS, RECIPE_LIMITS, type MaxMinutes } from "@/domain/contracts/recipe";
import type { FoodIndex } from "@/domain/food";
import { proteinPerServingOf } from "@/domain/recipe-fit";
import { RECIPE_TARGET_ACCEPT } from "@/domain/recipe-options";
import {
  GROUP_MAX_G,
  LIMIT_GROUPS,
  groupGrams,
  servingMaxGrams,
  type LimitGroup,
} from "@/domain/serving-limits";

/**
 * Schema of the model's response, the SAME for every request. The API compiles one grammar per
 * schema and caches it for 24 h: a per-request schema (ids or max time inside the schema) would pay
 * for that compilation on every recipe. Allowed ids and max time are checked afterwards, in
 * `recipeProblem`.
 */
export const recipeOutputSchema = z.object({
  title: z.string().min(3).max(RECIPE_LIMITS.title),
  summary: z.string().min(3).max(RECIPE_LIMITS.summary),
  prepMinutes: z
    .number()
    .int()
    .min(1)
    .max(Math.max(...MAX_MINUTES_OPTIONS)),
  ingredients: z
    .array(
      z.object({
        foodId: z.string().min(1).max(64),
        grams: z.number().positive().max(5000),
      }),
    )
    .min(RECIPE_LIMITS.ingredientsMin)
    .max(RECIPE_LIMITS.ingredientsMax),
  steps: z
    .array(z.string().min(3).max(RECIPE_LIMITS.step))
    .min(RECIPE_LIMITS.stepsMin)
    .max(RECIPE_LIMITS.stepsMax),
});

export type RecipeOutput = z.infer<typeof recipeOutputSchema>;

/**
 * Merges duplicate ingredients (sums the grams, keeps first-occurrence order). It's an error the
 * app fixes at no cost, instead of spending a second model call.
 */
export function mergeDuplicateIngredients(output: RecipeOutput): RecipeOutput {
  const merged = new Map<string, number>();
  for (const { foodId, grams } of output.ingredients) {
    merged.set(foodId, (merged.get(foodId) ?? 0) + grams);
  }
  if (merged.size === output.ingredients.length) return output;
  return {
    ...output,
    ingredients: [...merged].map(([foodId, grams]) => ({ foodId, grams })),
  };
}

/** Each shared limit, as the model reads it in the error. */
const GROUP_NAMES: Record<LimitGroup, string> = {
  meatFish: "a carne e o peixe",
  pulses: "as leguminosas",
};

/** Protein per serving, computed by the app from the TCA (never by the AI). */
export const proteinPerServing = proteinPerServingOf;

/**
 * Post-model validation: only ingredients from the list sent, time within the request, every
 * chosen protein source present, no duplicate ingredients, realistic grams per serving (`serving-limits`),
 * protein per serving between 1 and 120 g and, when the user chose the protein, within 20% of the
 * request (after the app's adjustment). Returns the problem description (for the second attempt)
 * or null.
 */
export function recipeProblem(
  output: RecipeOutput,
  context: {
    /** The ids sent to the model (base + allowed pantry). */
    allowedIds: ReadonlySet<string>;
    maxMinutes: MaxMinutes;
    proteinIds: readonly string[];
    servings: number;
    foods: FoodIndex;
    /** Only when the user chose the protein: the requested amount per serving, in grams. */
    requiredProteinG?: number;
  },
): string | null {
  const ids = output.ingredients.map((i) => i.foodId);
  const outside = ids.filter((id) => !context.allowedIds.has(id));
  if (outside.length > 0) {
    return `os ingredientes ${outside.join(", ")} não estão na lista; usa só os ids da lista`;
  }
  if (output.prepMinutes > context.maxMinutes) {
    return `prepMinutes (${output.prepMinutes}) passa o tempo máximo de ${context.maxMinutes} minutos`;
  }
  if (new Set(ids).size !== ids.length) return "há ingredientes repetidos; junta as quantidades";
  const missing = context.proteinIds.filter((id) => !ids.includes(id));
  if (missing.length > 0) return `faltam as fontes de proteína ${missing.join(", ")}`;
  for (const ingredient of output.ingredients) {
    const food = context.foods.get(ingredient.foodId);
    if (!food) return `ingrediente desconhecido ${ingredient.foodId}`;
    const perServing = ingredient.grams / context.servings;
    const max = servingMaxGrams(food);
    if (perServing > max) {
      return `${ingredient.foodId} tem ${Math.round(perServing)} g por dose (máximo ${max} g)`;
    }
  }
  for (const group of LIMIT_GROUPS) {
    const grams = groupGrams(group, output.ingredients, context.foods) / context.servings;
    const max = GROUP_MAX_G[group];
    if (grams > max) {
      return `${GROUP_NAMES[group]} somam ${Math.round(grams)} g por dose (máximo ${max} g)`;
    }
  }
  const protein = proteinPerServing(output.ingredients, context.servings, context.foods);
  const { min, max } = RECIPE_LIMITS.proteinPerServing;
  if (protein < min || protein > max) {
    return `a proteína por dose (${Math.round(protein)} g) tem de ficar entre ${min} e ${max} g`;
  }
  const required = context.requiredProteinG;
  if (required && Math.abs(protein - required) > required * RECIPE_TARGET_ACCEPT) {
    return `a proteína por dose (${Math.round(protein)} g) está longe dos ${required} g pedidos; muda as quantidades das fontes de proteína (ou junta outra)`;
  }
  return null;
}

/** cache_key = SHA-256 of everything that changes the recipe. */
export async function recipeCacheKey(parts: {
  foodIds: readonly string[];
  meal: string;
  postWorkout: boolean;
  preWorkout: boolean;
  mealTargetG: number;
  /** The protein was chosen by the user (the prompt text changes). */
  customTarget: boolean;
  /** Allowed pantry (changes with the user's restrictions) and equipment. */
  pantryIds: readonly string[];
  equipment: readonly string[];
  maxMinutes: number;
  servings: number;
  locale: string;
  promptVersion: number;
  model: string;
  foodDataVersion: number;
  variant: number;
}): Promise<string> {
  const canonical = JSON.stringify([
    [...parts.foodIds].sort(),
    parts.meal,
    parts.postWorkout,
    parts.preWorkout,
    Math.round(parts.mealTargetG / 5) * 5,
    parts.customTarget,
    [...parts.pantryIds].sort(),
    [...parts.equipment].sort(),
    parts.maxMinutes,
    parts.servings,
    parts.locale,
    parts.promptVersion,
    parts.model,
    parts.foodDataVersion,
    parts.variant,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const ALPHABET = "0123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";

/** Short public recipe id (10 characters, ~58 bits). */
export function shortId(length = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}
