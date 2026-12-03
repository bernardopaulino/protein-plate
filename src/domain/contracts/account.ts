import { z } from "zod";
import { mealSchema, portionCountSchema, portionIdSchema, slugSchema } from "./common";
import { planItemsSchema, type PlanItemInput } from "./plan";

export { CONSENT_VERSION } from "./profile";

/**
 * O dia do "Hoje", gravado depois de cada mudança. A meta e as refeições vêm do perfil no servidor,
 * nunca daqui; os ids dos itens são gerados de novo no servidor.
 */
export const saveDayInputSchema = z
  .object({
    items: planItemsSchema,
    /** The revision of the day these items are based on (optimistic concurrency). */
    revision: z.number().int().min(0),
  })
  .strict();

export type SaveDayInput = z.infer<typeof saveDayInputSchema>;

/**
 * What a save returns: the new revision, or, when the day changed elsewhere in the meantime (another
 * tab or device), nothing written and the latest day.
 */
export type SaveDayOutcome =
  | { status: "saved"; revision: number }
  | { status: "conflict"; items: PlanItemInput[]; revision: number };

/** "Adicionar ao meu dia" a partir do catálogo. */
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

export type AddToDayInput = z.infer<typeof addToDayInputSchema>;
