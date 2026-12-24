import { describe, expect, it } from "vitest";
import { FOOD_SECTIONS, FOOD_SUBGROUPS, foodSubgroup } from "@/domain/food-groups";
import { LISTED_FOODS, defaultPortionProtein } from "@/content/catalog";
import { catalogItems, catalogSections } from "./catalog-index";

describe("índice do catálogo para o browser", () => {
  const items = catalogItems("pt");

  it("tem cada alimento listado uma vez, pela ordem de content/foods", () => {
    expect(items.map((i) => i.id)).toEqual(LISTED_FOODS.map((f) => f.id));
  });

  it("traz a proteína calculada pela app e o grupo de cada alimento", () => {
    for (const food of LISTED_FOODS) {
      const item = items.find((i) => i.id === food.id)!;
      expect(item.protein).toBe(defaultPortionProtein(food));
      expect(item.subgroup).toBe(foodSubgroup(food));
      expect(item.name).toBe(food.name.pt);
    }
  });

  it("traz o nome em inglês normalizado para a pesquisa", () => {
    const grao = items.find((i) => i.name.startsWith("Grão"));
    expect(grao?.en).toContain("chickpea");
  });

  it("tem as 5 secções e todos os subgrupos, pela ordem do formulário", () => {
    const sections = catalogSections(
      (s) => s,
      (s) => s,
    );
    expect(sections.map((s) => s.id)).toEqual([...FOOD_SECTIONS]);
    expect(sections.flatMap((s) => s.subgroups.map((g) => g.id))).toEqual(
      FOOD_SUBGROUPS.map((g) => g.id),
    );
    expect(sections.every((s) => s.icon && s.subgroups.every((g) => g.icon))).toBe(true);
  });
});
