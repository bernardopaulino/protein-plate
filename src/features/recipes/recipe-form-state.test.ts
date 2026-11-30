import { describe, expect, it } from "vitest";
import { recipeRequestSchema } from "@/domain/contracts/recipe";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { RECIPE_TARGET } from "@/domain/recipe-options";
import {
  clampServings,
  clampTarget,
  initialMealFor,
  initialMinutesFor,
  initialSelection,
  recipeRequestBody,
  roundedMealTarget,
  typedTarget,
  type RecipeFormValues,
} from "./recipe-form-state";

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
    expect(roundedMealTarget(40) % RECIPE_TARGET.step).toBe(0);
  });

  it("o texto a meio não muda o valor", () => {
    expect(typedTarget("")).toBeNull();
    expect(typedTarget("abc")).toBeNull();
    expect(typedTarget(String(RECIPE_TARGET.min - 1))).toBeNull();
    expect(typedTarget(String(RECIPE_TARGET.max + 1))).toBeNull();
    expect(typedTarget("33.6")).toBe(34);
  });
});

describe("valores iniciais", () => {
  it("só aceita uma refeição da pessoa", () => {
    expect(initialMealFor("jantar", ["almoco", "jantar"])).toBe("jantar");
    expect(initialMealFor("ceia", ["almoco", "jantar"])).toBe("almoco");
    expect(initialMealFor("qualquer", ["jantar"])).toBe("jantar");
    expect(initialMealFor(null, [])).toBe("almoco");
  });

  it("alimentos sem repetidos, só os permitidos, até ao máximo", () => {
    const allowed = new Set(["a", "b", "c", "d", "e", "f", "g", "h"]);
    expect(initialSelection(["a", "a", "x", "b"], allowed)).toEqual(["a", "b"]);
    expect(initialSelection([...allowed], allowed)).toHaveLength(RECIPE_MAX_CHOSEN);
  });

  it("o tempo tem de ser uma das opções", () => {
    expect(initialMinutesFor(30, 20)).toBe(30);
    expect(initialMinutesFor(25, 20)).toBe(20);
    expect(initialMinutesFor(null, 45)).toBe(45);
  });

  it("doses entre 1 e 4", () => {
    expect(clampServings(0)).toBe(1);
    expect(clampServings(2.6)).toBe(3);
    expect(clampServings(9)).toBe(4);
  });
});

describe("corpo do pedido", () => {
  const base: RecipeFormValues = {
    meal: "almoco",
    picking: false,
    selected: ["peito-frango"],
    minutes: 20,
    servings: 1,
    locale: "pt",
    variant: 1,
    customTarget: false,
    target: 40,
    equipment: ["stove"],
    equipmentChanged: false,
  };

  it("sem mudanças, a app escolhe os alimentos e usa a meta e o perfil", () => {
    const body = recipeRequestBody(base);
    expect(body.foodIds).toEqual([]);
    expect(body).not.toHaveProperty("targetProteinG");
    expect(body).not.toHaveProperty("equipment");
    expect(recipeRequestSchema.safeParse(body).success).toBe(true);
  });

  it("leva os alimentos escolhidos, a proteína e o equipamento quando mudam", () => {
    const body = recipeRequestBody({
      ...base,
      picking: true,
      selected: ["peito-frango", "arroz-branco"],
      customTarget: true,
      target: 55,
      equipmentChanged: true,
      equipment: [],
    });
    expect(body.foodIds).toEqual(["peito-frango", "arroz-branco"]);
    expect(body.targetProteinG).toBe(55);
    expect(body.equipment).toEqual([]);
  });

  it("a variante fica entre 1 e 3", () => {
    expect(recipeRequestBody({ ...base, variant: 7 }).variant).toBe(3);
    expect(recipeRequestBody({ ...base, variant: 0 }).variant).toBe(1);
  });
});
