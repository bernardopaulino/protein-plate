"use server";

import { z } from "zod";
import { addToDayInputSchema, saveDayInputSchema } from "@/domain/contracts/account";
import { slugSchema } from "@/domain/contracts/common";
import type { Meal } from "@/domain/meals";
import { isAllowed } from "@/domain/preferences";
import { FOOD_INDEX } from "@/content/catalog";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { addDayItem, saveDayItems } from "../services/day";
import { loadProfile, restrictionsOf } from "../services/profile";
import { countedAction, invalid, unauthorized, type Result } from "./shared";

// Server Actions: o user ID vem sempre da sessão; tudo o que chega do cliente passa por Zod.
// Todas passam por `countedAction` (contadores do funcionamento: recusas e exceções).

/** Guarda o dia do "Hoje" (com debounce no browser). */
export const saveDayAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = saveDayInputSchema.safeParse(input);
  if (!parsed.success) return invalid;
  const saved = await saveDayItems(getDb(), session.user.id, parsed.data.items, FOOD_INDEX);
  return saved ? { ok: true, data: null } : { ok: false, code: "no_profile" };
});

export type AddToDayContext =
  | { signedIn: false }
  | { signedIn: true; onboarded: false }
  | { signedIn: true; onboarded: true; meals: Meal[]; allowed: boolean };

/** "Adicionar ao meu dia" no detalhe de um alimento (página pública): as refeições da pessoa. */
export const addToDayContextAction = countedAction(
  async (input: unknown): Promise<Result<AddToDayContext>> => {
    const parsed = z.object({ foodId: slugSchema }).strict().safeParse(input);
    if (!parsed.success) return invalid;
    const session = await getSession();
    if (!session) return { ok: true, data: { signedIn: false } };
    const profile = await loadProfile(getDb(), session.user.id);
    if (!profile?.onboardedAt) return { ok: true, data: { signedIn: true, onboarded: false } };
    const food = FOOD_INDEX.get(parsed.data.foodId);
    return {
      ok: true,
      data: {
        signedIn: true,
        onboarded: true,
        meals: profile.meals,
        allowed: Boolean(food && isAllowed(food, restrictionsOf(profile))),
      },
    };
  },
);

export const addToDayAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = addToDayInputSchema.safeParse(input);
  if (!parsed.success) return invalid;
  const result = await addDayItem(getDb(), session.user.id, parsed.data, FOOD_INDEX);
  return result === "ok" ? { ok: true, data: null } : { ok: false, code: result };
});
