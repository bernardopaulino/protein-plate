// zod/mini: the recipe forms parse these responses in the browser, so only the checks used reach the
// bundle (the request contracts, server-only, use classic Zod in recipe.ts).
import { z } from "zod/mini";
import { RECIPE_ERROR_CODES } from "../recipe-options";
import { mealSchema } from "./common";

/** `POST /api/v1/recipes`: the new recipe's id, or why there isn't one. */
export const recipeResponseSchema = z.union([
  z.object({ ok: z.literal(true), id: z.string(), cached: z.boolean() }),
  z.object({ ok: z.literal(false), code: z.enum(RECIPE_ERROR_CODES) }),
]);
export type RecipeResponse = z.infer<typeof recipeResponseSchema>;

/**
 * `POST /api/v1/recipes/day` (202): the job that generates the day after the response; the browser
 * follows it at `GET /api/v1/recipes/day/<jobId>`. Refusals for the whole request come right away.
 */
export const recipeDayResponseSchema = z.union([
  z.object({ ok: z.literal(true), jobId: z.string() }),
  z.object({
    ok: z.literal(false),
    code: z.enum(RECIPE_ERROR_CODES),
    /** With quota_exceeded: how many new recipes can still be generated today. */
    remaining: z.optional(z.int().check(z.gte(0))),
  }),
]);
export type RecipeDayResponse = z.infer<typeof recipeDayResponseSchema>;

/** `GET /api/v1/recipes/day/<jobId>`: each meal pending, with its recipe, or with its own error. */
export const recipeDayJobSchema = z.union([
  z.object({
    ok: z.literal(true),
    done: z.boolean(),
    meals: z.array(
      z.union([
        z.object({ meal: mealSchema, status: z.literal("pending") }),
        z.object({ meal: mealSchema, status: z.literal("ok"), id: z.string() }),
        z.object({
          meal: mealSchema,
          status: z.literal("failed"),
          code: z.enum(RECIPE_ERROR_CODES),
        }),
      ]),
    ),
  }),
  z.object({ ok: z.literal(false), code: z.enum(["unauthorized", "not_found"]) }),
]);
export type RecipeDayJob = z.infer<typeof recipeDayJobSchema>;
