// zod/mini: reaches the client through the guest store (see common.ts).
import { z } from "zod/mini";
import { mealSchema, portionCountSchema, portionIdSchema, slugSchema } from "./common";

/** Max items in a day (well above a real day; protects D1 and localStorage). */
export const PLAN_MAX_ITEMS = 60;

export const planItemSchema = z
  .object({
    id: z.string().check(z.minLength(1), z.maxLength(64)),
    meal: mealSchema,
    foodId: slugSchema,
    portionId: portionIdSchema,
    count: portionCountSchema,
  })
  .check(
    z.refine((i) => i.portionId.startsWith(`${i.foodId}:`), {
      message: "a porção não é deste alimento",
      path: ["portionId"],
    }),
  );

export type PlanItemInput = z.infer<typeof planItemSchema>;

export const planItemsSchema = z.array(planItemSchema).check(z.maxLength(PLAN_MAX_ITEMS));
