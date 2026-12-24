import { describe, expect, it } from "vitest";
import { recipeDayRequestSchema, recipeRequestSchema } from "@/domain/contracts/recipe";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { RECIPE_TARGET } from "@/domain/recipe-options";
import {
  clampServings,
  clampTarget,
  initialChoiceFor,
  initialMinutesFor,
  initialSelection,
  recipeDayRequestBody,
  recipeRequestBody,
  roundedMealTarget,
  typedTarget,
  type RecipeValues,
} from "./recipe-request";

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
  it("só aceita uma refeição da pessoa ou o dia todo", () => {
    expect(initialChoiceFor("jantar", ["almoco", "jantar"])).toBe("jantar");
    expect(initialChoiceFor("ceia", ["almoco", "jantar"])).toBe("almoco");
    expect(initialChoiceFor("qualquer", ["jantar"])).toBe("jantar");
    expect(initialChoiceFor(null, [])).toBe("almoco");
    expect(initialChoiceFor("dia", ["almoco", "jantar"])).toBe("dia");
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
  const base: RecipeValues = {
    meal: "almoco",
    selected: [],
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

  it("o dia todo leva só o que se aplica a todas as receitas", () => {
    const body = recipeDayRequestBody({ ...base, equipmentChanged: true });
    expect(body).toEqual({ maxMinutes: 20, servings: 1, locale: "pt", equipment: ["stove"] });
    expect(recipeDayRequestSchema.safeParse(body).success).toBe(true);
    expect(recipeDayRequestBody(base)).not.toHaveProperty("equipment");
  });

  it("a variante fica entre 1 e 3", () => {
    expect(recipeRequestBody({ ...base, variant: 7 }).variant).toBe(3);
    expect(recipeRequestBody({ ...base, variant: 0 }).variant).toBe(1);
  });
});
