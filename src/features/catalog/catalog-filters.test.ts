import { describe, expect, it } from "vitest";
import {
  groupItems,
  savedSection,
  searchIndex,
  searchItems,
  sectionCounts,
  sectionIndex,
} from "./catalog-filters";
import { catalogItems, catalogSections } from "./catalog-index";

const items = catalogItems("pt");
const sections = catalogSections(
  (s) => s,
  (s) => s,
);
const sectionOf = sectionIndex(sections);

it("as contagens das secções somam o total", () => {
  const counts = sectionCounts(items, sectionOf);
  const perSection = sections.reduce((sum, s) => sum + (counts.get(s.id) ?? 0), 0);
  expect(counts.get("all")).toBe(items.length);
  expect(perSection).toBe(items.length);
});

it("a pesquisa encontra sem acentos e em inglês, em todas as secções, com mais proteína primeiro", () => {
  const index = searchIndex(items);
  const find = (query: string) => searchItems(items, index, query);
  expect(find("grao").map((f) => f.id)).toContain("grao-bico");
  expect(find("chicken").map((f) => f.id)).toContain("peito-frango");
  expect(find("BANANA").length).toBeGreaterThan(0);
  const proteins = find("a").map((f) => f.protein);
  expect(proteins).toEqual([...proteins].sort((a, b) => b - a));
});

describe("grupos", () => {
  it("em Todos, por secção, com todos os alimentos", () => {
    const all = groupItems(items, "all", sections, sectionOf);
    expect(all.map((g) => g.id)).toEqual(sections.map((s) => s.id));
    expect(all.flatMap((g) => g.items)).toHaveLength(items.length);
  });

  it("numa secção, por subgrupo; nunca grupos vazios; mais proteína primeiro", () => {
    const protein = groupItems(items, "protein", sections, sectionOf);
    expect(protein.length).toBeGreaterThan(1);
    for (const group of protein) {
      expect(group.items.length).toBeGreaterThan(0);
      expect(group.items.every((f) => f.subgroup === group.id)).toBe(true);
      const values = group.items.map((f) => f.protein);
      expect(values).toEqual([...values].sort((a, b) => b - a));
    }
  });
});

it("a secção guardada na sessão só conta se ainda existir", () => {
  const ids = sections.map((s) => s.id);
  expect(savedSection("protein", ids)).toBe("protein");
  expect(savedSection("all", ids)).toBe("all");
  for (const value of ["x", null, 3, { section: "protein" }]) {
    expect(savedSection(value, ids)).toBeNull();
  }
});
