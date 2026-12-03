import { describe, expect, it } from "vitest";
import { FOOD_INDEX, foodNameById, recipeFoods } from "./catalog";

describe("catálogo: ids que já não existem", () => {
  it("foodNameById: o nome no idioma pedido, ou o próprio id se o alimento saiu do catálogo", () => {
    expect(foodNameById("ovo", "pt")).toBe(FOOD_INDEX.get("ovo")?.name.pt);
    expect(foodNameById("ovo", "en")).toBe(FOOD_INDEX.get("ovo")?.name.en);
    expect(foodNameById("ja-nao-existe", "pt")).toBe("ja-nao-existe");
  });

  it("recipeFoods: os alimentos da receita por ordem, sem a despensa nem ids que já não existem", () => {
    const pantry = [...FOOD_INDEX.values()].find((f) => f.role === "pantry");
    expect(pantry).toBeDefined();
    const foods = recipeFoods([
      { foodId: "peito-frango" },
      { foodId: pantry?.id ?? "" },
      { foodId: "ja-nao-existe" },
      { foodId: "arroz-branco" },
    ]);
    expect(foods.map((f) => f.id)).toEqual(["peito-frango", "arroz-branco"]);
  });
});
