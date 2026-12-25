import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mealPlate, recipePlate } from "@/content/food-images";
import { FOOD_IMAGES } from "@/content/food-images.generated";
import { FOODS } from "@/content/foods.generated";
import type { PlanItem } from "@/domain/protein";

const PUBLIC = join(import.meta.dirname, "..", "..", "public");

const item = (foodId: string, count = 1): PlanItem => {
  const food = FOODS.find((f) => f.id === foodId);
  const portion = food?.portions[0];
  if (!portion) throw new Error(foodId);
  return { id: foodId, meal: "almoco", foodId, portionId: portion.id, count };
};

describe("imagens dos pratos", () => {
  it("cada imagem existe em public/food-images, com o hash no nome, e não sobra nenhuma", () => {
    const urls = new Set(Object.values(FOOD_IMAGES));
    for (const url of urls) {
      expect(url).toMatch(/^\/food-images\/[a-z0-9-]+\.[0-9a-f]{10}\.webp$/);
      expect(existsSync(join(PUBLIC, url)), url).toBe(true);
    }
    const files = readdirSync(join(PUBLIC, "food-images")).map((f) => `/food-images/${f}`);
    expect(files.sort()).toEqual([...urls].sort());
  });

  it("só alimentos do catálogo, sem a despensa nem os que a peça não mostra", () => {
    const listed = new Set(FOODS.filter((f) => f.role !== "pantry").map((f) => f.id));
    expect(Object.keys(FOOD_IMAGES).filter((id) => !listed.has(id))).toEqual([]);
    for (const id of ["camarao", "batata", "tofu-firme", "kiwi"]) {
      expect(FOOD_IMAGES[id], id).toBeUndefined();
    }
  });

  it("refeição: o alimento que dá mais proteína; se não tem imagem, o seguinte", () => {
    expect(mealPlate([item("arroz-branco"), item("peito-frango")])).toBe(
      FOOD_IMAGES["peito-frango"],
    );
    expect(mealPlate([item("camarao", 4), item("arroz-branco")])).toBe(FOOD_IMAGES["arroz-branco"]);
    expect(mealPlate([item("camarao")])).toBeNull();
    expect(mealPlate([])).toBeNull();
  });

  it("receita: conta os gramas de cada ingrediente e ignora a despensa", () => {
    const rice = { foodId: "arroz-branco", grams: 80 };
    expect(recipePlate([rice, { foodId: "ovo", grams: 120 }])).toBe(FOOD_IMAGES["ovo"]);
    expect(recipePlate([rice, { foodId: "ovo", grams: 5 }])).toBe(FOOD_IMAGES["arroz-branco"]);
    expect(recipePlate([{ foodId: "azeite", grams: 10 }])).toBeNull();
    expect(recipePlate([{ foodId: "ja-nao-existe", grams: 100 }])).toBeNull();
  });
});
