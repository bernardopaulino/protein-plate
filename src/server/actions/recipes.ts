"use server";

import { z } from "zod";
import { mealSchema } from "@/domain/contracts/common";
import type { Meal } from "@/domain/meals";
import { FOOD_INDEX } from "@/content/catalog";
import { getSession } from "../auth/session";
import { getDb } from "../db/client";
import { applyRecipeToDay, applyRecipesToDay } from "../services/day";
import { loadProfile } from "../services/profile";
import {
  listRecentRecipes,
  recipeStateFor,
  setRecipeFavorite,
  setRecipeSaved,
} from "../services/user-recipes";
import { countedAction, invalid, unauthorized, type Result } from "./shared";

// Server Actions: o user ID vem sempre da sessão; tudo o que chega do cliente passa por Zod.
// Todas passam por `countedAction` (contadores do funcionamento: recusas e exceções).

// As receitas da pessoa: guardar, favoritas, histórico e usá-las no dia.

const recipeIdSchema = z.string().regex(/^[0-9a-zA-Z]{6,20}$/);

export const setRecipeSavedAction = countedAction(
  async (input: unknown): Promise<Result<boolean>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, saved: z.boolean() })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    const saved = await setRecipeSaved(
      getDb(),
      session.user.id,
      parsed.data.recipeId,
      parsed.data.saved,
    );
    return { ok: true, data: saved };
  },
);

export type RecipeState =
  | { signedIn: false }
  | {
      signedIn: true;
      saved: boolean;
      favorite: boolean;
      /** Refeições da pessoa (vazio sem o formulário concluído) para "Usar no meu dia". */
      meals: Meal[];
    };

/** O estado de uma receita para quem a vê (a página é pública e igual para toda a gente). */
export const recipeStateAction = countedAction(
  async (input: unknown): Promise<Result<RecipeState>> => {
    const parsed = z.object({ recipeId: recipeIdSchema }).strict().safeParse(input);
    if (!parsed.success) return invalid;
    const session = await getSession();
    if (!session) return { ok: true, data: { signedIn: false } };
    const db = getDb();
    const [state, profile] = await Promise.all([
      recipeStateFor(db, session.user.id, parsed.data.recipeId),
      loadProfile(db, session.user.id),
    ]);
    return {
      ok: true,
      data: { signedIn: true, ...state, meals: profile?.onboardedAt ? profile.meals : [] },
    };
  },
);

export const setRecipeFavoriteAction = countedAction(
  async (input: unknown): Promise<Result<{ saved: boolean; favorite: boolean }>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, favorite: z.boolean() })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    return {
      ok: true,
      data: await setRecipeFavorite(
        getDb(),
        session.user.id,
        parsed.data.recipeId,
        parsed.data.favorite,
      ),
    };
  },
);

/** "Usar no meu almoço": os alimentos da refeição passam a ser os da receita. */
export const applyRecipeToDayAction = countedAction(
  async (input: unknown): Promise<Result<null>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    const parsed = z
      .object({ recipeId: recipeIdSchema, meal: mealSchema })
      .strict()
      .safeParse(input);
    if (!parsed.success) return invalid;
    const result = await applyRecipeToDay(
      getDb(),
      session.user.id,
      parsed.data.recipeId,
      parsed.data.meal,
      FOOD_INDEX,
    );
    return result === "ok" ? { ok: true, data: null } : { ok: false, code: result };
  },
);

/** "Pôr o dia todo no meu dia": cada refeição passa a ter uma dose da sua receita. */
export const applyRecipeDayAction = countedAction(async (input: unknown): Promise<Result<null>> => {
  const session = await getSession();
  if (!session) return unauthorized;
  const parsed = z
    .object({
      recipes: z
        .array(z.object({ recipeId: recipeIdSchema, meal: mealSchema }).strict())
        .min(1)
        .max(6),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) return invalid;
  const result = await applyRecipesToDay(getDb(), session.user.id, parsed.data.recipes, FOOD_INDEX);
  return result === "ok" ? { ok: true, data: null } : { ok: false, code: result };
});

export const listRecentRecipesAction = countedAction(
  async (): Promise<Result<Awaited<ReturnType<typeof listRecentRecipes>>>> => {
    const session = await getSession();
    if (!session) return unauthorized;
    return { ok: true, data: await listRecentRecipes(getDb(), session.user.id) };
  },
);
