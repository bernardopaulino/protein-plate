import { describe, expect, it } from "vitest";
import { FOOD_INDEX, foodNameById } from "./catalog";

describe("catálogo: ids que já não existem", () => {
  it("foodNameById: o nome no idioma pedido, ou o próprio id se o alimento saiu do catálogo", () => {
    expect(foodNameById("ovo", "pt")).toBe(FOOD_INDEX.get("ovo")?.name.pt);
    expect(foodNameById("ovo", "en")).toBe(FOOD_INDEX.get("ovo")?.name.en);
    expect(foodNameById("ja-nao-existe", "pt")).toBe("ja-nao-existe");
  });
});
