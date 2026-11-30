import { describe, expect, it } from "vitest";
import { MEALS } from "@/domain/meals";
import {
  catalogResults,
  filterItems,
  groupResults,
  searchIndex,
  sectionCounts,
  sectionIndex,
  sorterFor,
  validSavedState,
} from "./catalog-filters";
import { catalogItems, catalogSections } from "./catalog-index";

const items = catalogItems("pt", (c) => c);
const sections = catalogSections(
  (s) => s,
  (s) => s,
);
const sectionOf = sectionIndex(sections);
const byProtein = sorterFor("protein", "pt");

describe("filtros", () => {
  it("a refeição usa o bit de cada refeição", () => {
    const jantar = filterItems(items, "jantar", "");
    const bit = 1 << MEALS.indexOf("jantar");
    expect(jantar.length).toBeGreaterThan(0);
    expect(jantar.length).toBeLessThanOrEqual(items.length);
    expect(jantar.every((f) => (f.meals & bit) !== 0)).toBe(true);
  });

  it("a preparação filtra pela facilidade; sem filtros fica tudo", () => {
    expect(filterItems(items, "", "1").every((f) => f.ease === 1)).toBe(true);
    expect(filterItems(items, "", "")).toHaveLength(items.length);
  });

  it("as contagens das secções somam o total", () => {
    const counts = sectionCounts(items, sectionOf);
    const perSection = sections.reduce((sum, s) => sum + (counts.get(s.id) ?? 0), 0);
    expect(counts.get("all")).toBe(items.length);
    expect(perSection).toBe(items.length);
  });
});

describe("pesquisa e ordem", () => {
  it("encontra sem acentos e em inglês, em todas as secções", () => {
    const search = searchIndex(items);
    const find = (query: string) =>
      catalogResults({
        filtered: items,
        query,
        search,
        section: "protein",
        sectionOf,
        sorter: byProtein,
      }).map((f) => f.id);
    expect(find("grao")).toEqual(expect.arrayContaining(["grao-bico"]));
    expect(find("chicken")).toEqual(expect.arrayContaining(["peito-frango"]));
    expect(find("BANANA").length).toBeGreaterThan(0);
  });

  it("sem pesquisa, só a secção escolhida, com mais proteína primeiro", () => {
    const results = catalogResults({
      filtered: items,
      query: "",
      search: null,
      section: "protein",
      sectionOf,
      sorter: byProtein,
    });
    expect(results.every((f) => sectionOf(f) === "protein")).toBe(true);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1]!.protein).toBeGreaterThanOrEqual(results[i]!.protein);
    }
  });

  it("por nome segue a ordem do idioma", () => {
    const names = [...items].sort(sorterFor("name", "pt")).map((f) => f.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt")));
  });
});

describe("grupos", () => {
  it("em Todos, por secção; numa secção, por subgrupo; nunca grupos vazios", () => {
    const all = groupResults({
      results: items,
      section: "all",
      sections,
      sectionOf,
      sorter: byProtein,
    });
    expect(all.map((g) => g.id)).toEqual(sections.map((s) => s.id));
    const protein = groupResults({
      results: items.filter((f) => sectionOf(f) === "protein"),
      section: "protein",
      sections,
      sectionOf,
      sorter: byProtein,
    });
    expect(protein.length).toBeGreaterThan(1);
    expect(
      protein.every((g) => g.items.length > 0 && g.items.every((f) => f.subgroup === g.id)),
    ).toBe(true);
  });
});

describe("filtros guardados na sessão", () => {
  const ids = sections.map((s) => s.id);

  it("aceita só os campos válidos", () => {
    expect(
      validSavedState({ section: "protein", meal: "jantar", ease: "2", sort: "name" }, ids),
    ).toEqual({ section: "protein", meal: "jantar", ease: "2", sort: "name" });
    expect(
      validSavedState({ section: "x", meal: "brunch", ease: "9", sort: "toString" }, ids),
    ).toEqual({});
  });

  it("ignora valores estragados", () => {
    expect(validSavedState(null, ids)).toEqual({});
    expect(validSavedState("texto", ids)).toEqual({});
  });
});
