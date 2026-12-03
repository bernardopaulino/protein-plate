import type { FoodSection } from "@/domain/food-groups";
import { MEALS, isMeal, type Meal } from "@/domain/meals";
import { isOneOf } from "@/domain/one-of";
import type { Locale } from "@/i18n/routing";
import { normalizeSearch } from "@/lib/search";
import type { CatalogGroup, CatalogItem, CatalogSection } from "./catalog-types";

/*
 * As regras do catálogo, sem React: filtros por refeição e preparação, pesquisa, ordem, grupos
 * (por subgrupo numa secção, por secção em "Todos") e os filtros guardados na sessão.
 */

export type Sort = "protein" | "density" | "ease" | "name";
export type EaseFilter = "1" | "2" | "3";
export type SectionFilter = FoodSection | "all";

export const SORTS = ["protein", "density", "ease", "name"] as const satisfies readonly Sort[];
export const EASE_FILTERS = ["1", "2", "3"] as const satisfies readonly EaseFilter[];

const SORTERS: Record<Sort, (locale: Locale) => (a: CatalogItem, b: CatalogItem) => number> = {
  protein: () => (a, b) => b.protein - a.protein,
  density: () => (a, b) => b.density - a.density || b.protein - a.protein,
  ease: () => (a, b) => a.ease - b.ease || b.protein - a.protein,
  name: (locale) => (a, b) => a.name.localeCompare(b.name, locale),
};

export function sorterFor(sort: Sort, locale: Locale) {
  return SORTERS[sort](locale);
}

/** Filtros de hoje guardados na sessão: ao voltar do detalhe, o catálogo está como estava. */
export const STATE_KEY = "protein-plate:catalog";

export interface SavedState {
  section: SectionFilter;
  meal: Meal | "";
  ease: EaseFilter | "";
  sort: Sort;
}

/** Só os campos guardados que ainda são válidos (o valor pode ser antigo ou estar estragado). */
export function validSavedState(
  saved: unknown,
  sectionIds: readonly FoodSection[],
): Partial<SavedState> {
  if (typeof saved !== "object" || saved === null) return {};
  // Widening only: every value is checked below before it is kept
  const s: Record<string, unknown> = { ...saved };
  const valid: Partial<SavedState> = {};
  if (s.section === "all" || isOneOf(sectionIds, s.section)) valid.section = s.section;
  if (s.meal === "" || isMeal(s.meal)) valid.meal = s.meal;
  if (s.ease === "" || isOneOf(EASE_FILTERS, s.ease)) valid.ease = s.ease;
  if (isOneOf(SORTS, s.sort)) valid.sort = s.sort;
  return valid;
}

/** A secção de cada alimento, pelo subgrupo. */
export function sectionIndex(sections: readonly CatalogSection[]) {
  const by = new Map<string, FoodSection>();
  for (const s of sections) for (const g of s.subgroups) by.set(g.id, s.id);
  return (item: CatalogItem) => by.get(item.subgroup);
}

/** Refeição e preparação valem para tudo (também para as contagens das secções). */
export function filterItems(
  items: readonly CatalogItem[],
  meal: Meal | "",
  ease: EaseFilter | "",
): CatalogItem[] {
  const mealBit = meal === "" ? 0 : 1 << MEALS.indexOf(meal);
  return items.filter(
    (f) => (mealBit === 0 || (f.meals & mealBit) !== 0) && (ease === "" || String(f.ease) === ease),
  );
}

/** Quantos alimentos há em cada secção (e em "Todos"), depois dos filtros. */
export function sectionCounts(
  filtered: readonly CatalogItem[],
  sectionOf: (item: CatalogItem) => FoodSection | undefined,
) {
  const by = new Map<SectionFilter, number>([["all", filtered.length]]);
  for (const f of filtered) {
    const s = sectionOf(f);
    if (s) by.set(s, (by.get(s) ?? 0) + 1);
  }
  return by;
}

/** O texto da pesquisa de cada alimento: o nome nos dois idiomas, normalizado. */
export function searchIndex(items: readonly CatalogItem[]) {
  return new Map(items.map((f) => [f.id, `${normalizeSearch(f.name)} ${f.en}`]));
}

/**
 * Os resultados, ordenados: com pesquisa, tudo o que a encontra (as secções não contam); sem ela,
 * os da secção escolhida.
 */
export function catalogResults({
  filtered,
  query,
  search,
  section,
  sectionOf,
  sorter,
}: {
  filtered: readonly CatalogItem[];
  query: string;
  /** O índice da pesquisa (searchIndex); null sem pesquisa */
  search: ReadonlyMap<string, string> | null;
  section: SectionFilter;
  sectionOf: (item: CatalogItem) => FoodSection | undefined;
  sorter: (a: CatalogItem, b: CatalogItem) => number;
}): CatalogItem[] {
  const q = normalizeSearch(query);
  return (
    search
      ? filtered.filter((f) => search.get(f.id)?.includes(q))
      : filtered.filter((f) => section === "all" || sectionOf(f) === section)
  ).sort(sorter);
}

export type ResultGroup = CatalogGroup & { items: CatalogItem[] };

/** Grupos: por secção em "Todos"; por subgrupo dentro de uma secção (pela ordem do subgrupo). */
export function groupResults({
  results,
  section,
  sections,
  sectionOf,
  sorter,
}: {
  results: readonly CatalogItem[];
  section: SectionFilter;
  sections: readonly CatalogSection[];
  sectionOf: (item: CatalogItem) => FoodSection | undefined;
  sorter: (a: CatalogItem, b: CatalogItem) => number;
}): ResultGroup[] {
  if (section === "all") {
    return sections
      .map((s) => ({ ...s, items: results.filter((f) => sectionOf(f) === s.id) }))
      .filter((g) => g.items.length > 0);
  }
  const subgroups = sections.find((s) => s.id === section)?.subgroups ?? [];
  return subgroups
    .map((g) => ({
      ...g,
      items: results
        .filter((f) => f.subgroup === g.id)
        .sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id))
        .sort(sorter),
    }))
    .filter((g) => g.items.length > 0);
}
