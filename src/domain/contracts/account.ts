import { z } from "zod";
import { mealSchema, portionCountSchema, portionIdSchema, slugSchema } from "./common";
import { planItemsSchema, type PlanItemInput } from "./plan";

/**
 * The foods of "Refeições", saved after every change. The target and the meals come from the profile on the
 * server, never from here; item ids are regenerated on the server.
 */
export const saveDayInputSchema = z
  .object({
    items: planItemsSchema,
    /** The revision of the day these items are based on (optimistic concurrency). */
    revision: z.number().int().min(0),
  })
  .strict();

/**
 * What a save returns: the new revision, or, when the day changed elsewhere in the meantime (another
 * tab or device), nothing written and the latest day.
 */
export type SaveDayOutcome =
  | { status: "saved"; revision: number }
  | { status: "conflict"; items: PlanItemInput[]; revision: number };

/** "Adicionar a uma refeição" from the catalog. */
export const addToDayInputSchema = z
  .object({
    meal: mealSchema,
    foodId: slugSchema,
    portionId: portionIdSchema,
    count: portionCountSchema,
  })
  .strict()
  .refine((i) => i.portionId.startsWith(`${i.foodId}:`), {
    message: "a porção não é deste alimento",
    path: ["portionId"],
  });
