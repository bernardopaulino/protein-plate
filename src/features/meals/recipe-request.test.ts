import { describe, expect, it } from "vitest";
import {
  recipeDayRequestSchema,
  recipeRequestSchema,
  type MealRecipe,
} from "@/domain/contracts/recipe";
import { RECIPE_TARGET } from "@/domain/recipe-options";
import {
  clampTarget,
  initialOptions,
  nextVariant,
  recipeDayRequestBody,
  recipeRequestBody,
  roundedMealTarget,
  sameEquipment,
  typedTarget,
  type CookingProfile,
} from "./recipe-request";

const profile: CookingProfile = { cookMinutes: 20, equipment: ["stove", "microwave"] };
const recipe: MealRecipe = {
  id: "abc",
  title: "Omelete",
  meal: "almoco",
  prepMinutes: 15,
  proteinPerServingG: 38,
  image: null,
  kcal: 420,
  servings: 2,
  variant: 1,
  customTargetG: null,
  equipment: ["stove"],
};

describe("proteína à escolha", () => {
  it("fica inteira e dentro dos limites", () => {
    expect(clampTarget(42.4)).toBe(42);
    expect(clampTarget(RECIPE_TARGET.min - 5)).toBe(RECIPE_TARGET.min);
    expect(clampTarget(RECIPE_TARGET.max + 5)).toBe(RECIPE_TARGET.max);
    expect(clampTarget(Number.NaN)).toBe(RECIPE_TARGET.min);
  });

  it("começa na meta da refeição arredondada ao passo dos botões", () => {
    expect(roundedMealTarget(37)).toBe(35);
    expect(roundedMealTarget(38)).toBe(40);
    expect(roundedMealTarget(3)).toBe(RECIPE_TARGET.min);
  });

  it("o texto a meio não muda o valor", () => {
    expect(typedTarget("")).toBeNull();
    expect(typedTarget("abc")).toBeNull();
    expect(typedTarget(String(RECIPE_TARGET.min - 1))).toBeNull();
    expect(typedTarget(String(RECIPE_TARGET.max + 1))).toBeNull();
    expect(typedTarget("33.6")).toBe(34);
  });
});

describe("opções de uma receita", () => {
  it("começam nas preferências; com uma receita na refeição, no que ela pediu", () => {
    expect(initialOptions(profile)).toEqual({
      minutes: 20,
      servings: 1,
      equipment: ["stove", "microwave"],
      targetG: null,
    });
    expect(initialOptions(profile, { ...recipe, customTargetG: 45 })).toEqual({
      minutes: 20,
      servings: 2,
      equipment: ["stove"],
      targetG: 45,
    });
  });

  it("uma receita mais demorada do que o tempo das preferências sobe o tempo pedido", () => {
    expect(initialOptions(profile, { ...recipe, prepMinutes: 28 }).minutes).toBe(30);
    expect(initialOptions(profile, { ...recipe, prepMinutes: 90 }).minutes).toBe(20);
  });

  it("receitas sem equipamento guardado usam o das preferências; sem cozinhar fica sem cozinhar", () => {
    expect(initialOptions(profile, { ...recipe, equipment: null }).equipment).toEqual(
      profile.equipment,
    );
    expect(initialOptions(profile, { ...recipe, equipment: [] }).equipment).toEqual([]);
  });

  it("'Gerar outra' roda pelas três variantes", () => {
    expect(nextVariant()).toBe(1);
    expect([1, 2, 3].map((variant) => nextVariant({ variant }))).toEqual([2, 3, 1]);
  });

  it("o equipamento compara-se sem contar com a ordem", () => {
    expect(sameEquipment(["stove", "oven"], ["oven", "stove"])).toBe(true);
    expect(sameEquipment(["stove"], ["oven"])).toBe(false);
    expect(sameEquipment(["stove"], [])).toBe(false);
  });
});

describe("corpo do pedido", () => {
  const base = {
    meal: "almoco" as const,
    foodIds: ["peito-frango", "arroz-branco"],
    variant: 1,
    options: initialOptions(profile),
    profile,
    locale: "pt" as const,
  };

  it("sem mudanças, leva os alimentos da refeição e o servidor usa a meta e o perfil", () => {
    const body = recipeRequestBody(base);
    expect(body.foodIds).toEqual(["peito-frango", "arroz-branco"]);
    expect(body).not.toHaveProperty("targetProteinG");
    expect(body).not.toHaveProperty("equipment");
    expect(recipeRequestSchema.safeParse(body).success).toBe(true);
  });

  it("leva a proteína e o equipamento quando mudam", () => {
    const body = recipeRequestBody({
      ...base,
      options: { ...base.options, targetG: 55, equipment: [] },
    });
    expect(body.targetProteinG).toBe(55);
    expect(body.equipment).toEqual([]);
    expect(recipeRequestSchema.safeParse(body).success).toBe(true);
  });

  it("o dia todo pede só as refeições que faltam, com o tempo das preferências", () => {
    const body = recipeDayRequestBody(["almoco", "jantar"], profile, "en");
    expect(body).toEqual({
      meals: ["almoco", "jantar"],
      maxMinutes: 20,
      servings: 1,
      locale: "en",
    });
    expect(recipeDayRequestSchema.safeParse(body).success).toBe(true);
  });
});
