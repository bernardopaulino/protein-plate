import type { RecipeRequest } from "@/domain/contracts/recipe";
import { isMeal, type Meal } from "@/domain/meals";
import type { Equipment } from "@/domain/preferences";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { MAX_MINUTES_OPTIONS, RECIPE_TARGET, type MaxMinutes } from "@/domain/recipe-options";

/*
 * As regras do formulário "Nova receita", sem React: os valores iniciais (vindos do endereço, de
 * "Gerar outra" ou do "O meu dia"), os limites da proteína escolhida e o corpo do pedido.
 */

/** A proteína escolhida: inteiro, nos limites e em passos de 1 g (os botões andam de 5 em 5). */
export function clampTarget(value: number): number {
  if (!Number.isFinite(value)) return RECIPE_TARGET.min;
  return Math.min(RECIPE_TARGET.max, Math.max(RECIPE_TARGET.min, Math.round(value)));
}

/** A meta da refeição arredondada ao passo dos botões (o ponto de partida da proteína à escolha). */
export function roundedMealTarget(mealTarget: number): number {
  return Math.round(mealTarget / RECIPE_TARGET.step) * RECIPE_TARGET.step;
}

/** O que se escreve no campo só conta quando é um número dentro dos limites (senão, espera). */
export function typedTarget(text: string): number | null {
  if (text === "") return null;
  const value = Number(text);
  return value >= RECIPE_TARGET.min && value <= RECIPE_TARGET.max ? Math.round(value) : null;
}

/** A refeição pedida, se for uma das da pessoa; senão a primeira (ou o almoço). */
export function initialMealFor(requested: string | null, meals: readonly Meal[]): Meal {
  return requested && isMeal(requested) && meals.includes(requested)
    ? requested
    : (meals[0] ?? "almoco");
}

/** Os alimentos pedidos: sem repetidos, só os permitidos, no máximo RECIPE_MAX_CHOSEN. */
export function initialSelection(requested: readonly string[], allowed: ReadonlySet<string>) {
  return [...new Set(requested)].filter((id) => allowed.has(id)).slice(0, RECIPE_MAX_CHOSEN);
}

/** O tempo pedido, se for uma das opções; senão o do perfil. */
export function initialMinutesFor(requested: number | null, fallback: MaxMinutes): MaxMinutes {
  return requested !== null && (MAX_MINUTES_OPTIONS as readonly number[]).includes(requested)
    ? (requested as MaxMinutes)
    : fallback;
}

/** Doses entre 1 e 4. */
export function clampServings(value: number): number {
  return Math.min(4, Math.max(1, Math.round(value)));
}

export interface RecipeFormValues {
  meal: Meal;
  picking: boolean;
  selected: readonly string[];
  minutes: MaxMinutes;
  servings: number;
  locale: RecipeRequest["locale"];
  variant: number;
  customTarget: boolean;
  target: number;
  equipment: readonly Equipment[];
  equipmentChanged: boolean;
}

/**
 * O corpo do POST /api/recipes. A proteína e o equipamento só vão quando a pessoa os mudou: sem
 * eles, o servidor usa a meta da refeição e o perfil. Sem "escolher alimentos", a app escolhe.
 */
export function recipeRequestBody(values: RecipeFormValues) {
  return {
    foodIds: values.picking ? [...values.selected] : [],
    meal: values.meal,
    maxMinutes: values.minutes,
    servings: values.servings,
    locale: values.locale,
    variant: Math.min(3, Math.max(1, Math.round(values.variant))),
    ...(values.customTarget ? { targetProteinG: values.target } : {}),
    ...(values.equipmentChanged ? { equipment: [...values.equipment] } : {}),
  };
}
