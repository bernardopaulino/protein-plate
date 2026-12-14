// zod/mini: the recipe forms parse these responses in the browser, so only the checks used reach the
// bundle (the request contracts, server-only, use classic Zod in recipe.ts).
import { z } from "zod/mini";
import { RECIPE_ERROR_CODES } from "../recipe-options";
import { mealSchema } from "./common";

/** `POST /api/recipes`: the new recipe's id, or why there isn't one. */
export const recipeResponseSchema = z.union([
  z.object({ ok: z.literal(true), id: z.string(), cached: z.boolean() }),
  z.object({ ok: z.literal(false), code: z.enum(RECIPE_ERROR_CODES) }),
]);
export type RecipeResponse = z.infer<typeof recipeResponseSchema>;

/** `POST /api/recipes/day`: each meal brings its recipe or its own error (the rest of the day still counts). */
export const recipeDayResponseSchema = z.union([
  z.object({
    ok: z.literal(true),
    recipes: z.array(
      z.union([
        z.object({ meal: mealSchema, ok: z.literal(true), id: z.string() }),
        z.object({ meal: mealSchema, ok: z.literal(false), code: z.enum(RECIPE_ERROR_CODES) }),
      ]),
    ),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum(RECIPE_ERROR_CODES),
    /** With quota_exceeded: how many new recipes can still be generated today. */
    remaining: z.optional(z.int().check(z.gte(0))),
  }),
]);
export type RecipeDayResponse = z.infer<typeof recipeDayResponseSchema>;
