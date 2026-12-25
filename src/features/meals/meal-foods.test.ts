import { describe, expect, it } from "vitest";
import { FOOD_INDEX, LISTED_FOODS } from "@/content/catalog";
import { SUGGESTED, mealFoods } from "./meal-foods";

const base = {
  foods: LISTED_FOODS,
  meal: "lanche",
  query: "",
  preferred: new Set<string>(),
  inMeal: new Set<string>(),
} as const;

describe("alimentos para juntar a uma refeição", () => {
  it("sem pesquisa, poucas sugestões e todas da refeição", () => {
    const foods = mealFoods(base);
    expect(foods).toHaveLength(SUGGESTED);
    expect(foods.every((f) => f.moments.includes("lanche"))).toBe(true);
    // Protein sources that need no cooking come first
    expect(foods[0]).toMatchObject({ role: "protein", ease: 1 });
  });

  it("os alimentos de que a pessoa gosta vêm primeiro", () => {
    const last = LISTED_FOODS.filter(
      (f) => f.moments.includes("lanche") && f.role !== "protein",
    ).at(-1)!;
    expect(mealFoods(base).map((f) => f.id)).not.toContain(last.id);
    expect(mealFoods({ ...base, preferred: new Set([last.id]) })[0]?.id).toBe(last.id);
  });

  it("o que já está na refeição não se sugere, mas encontra-se na pesquisa", () => {
    const first = mealFoods(base)[0]!;
    const inMeal = new Set([first.id]);
    expect(mealFoods({ ...base, inMeal }).map((f) => f.id)).not.toContain(first.id);
    const found = mealFoods({ ...base, inMeal, query: first.name.pt });
    expect(found.map((f) => f.id)).toContain(first.id);
  });

  it("a pesquisa vê também os alimentos de outras refeições, nunca a despensa", () => {
    const foods = [...FOOD_INDEX.values()];
    const cod = mealFoods({ ...base, foods, query: "bacalhau" });
    expect(cod.length).toBeGreaterThan(0);
    expect(cod.some((f) => !f.moments.includes("lanche"))).toBe(true);
    expect(mealFoods({ ...base, foods, query: "azeite" }).every((f) => f.role !== "pantry")).toBe(
      true,
    );
    expect(mealFoods({ ...base, query: "xyz" })).toEqual([]);
  });
});
