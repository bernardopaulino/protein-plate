import type { FoodSection } from "@/domain/food-groups";
import { MEALS, isMeal, type Meal } from "@/domain/meals";
import { isOneOf } from "@/domain/one-of";
import type { Locale } from "@/i18n/routing";
import { normalizeSearch } from "@/lib/search";
import type { CatalogGroup, CatalogItem, CatalogSection } from "./catalog-types";

/*
 * The catalog rules, without React: filters by meal and preparation, search, sort, groups (by
 * subgroup within a section, by section in "Todos") and the filters saved in the session.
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

/** Current filters, saved in the session: back from the detail page, the catalog is unchanged. */
export const STATE_KEY = "protein-plate:catalog";

export interface SavedState {
  section: SectionFilter;
  meal: Meal | "";
  ease: EaseFilter | "";
  sort: Sort;
}

/** Only the saved fields that are still valid (the value may be stale or corrupted). */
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

/** Each food's section, from its subgroup. */
export function sectionIndex(sections: readonly CatalogSection[]) {
  const by = new Map<string, FoodSection>();
  for (const s of sections) for (const g of s.subgroups) by.set(g.id, s.id);
  return (item: CatalogItem) => by.get(item.subgroup);
}

/** Meal and preparation apply to everything (including the section counts). */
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

/** How many foods each section (and "Todos") has, after the filters. */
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

/** Each food's search text: its name in both languages, normalized. */
export function searchIndex(items: readonly CatalogItem[]) {
  return new Map(items.map((f) => [f.id, `${normalizeSearch(f.name)} ${f.en}`]));
}

/**
 * The results, sorted: with a search, everything that matches it (sections don't count); without
 * one, the chosen section's foods.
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
  /** The search index (searchIndex); null without a search */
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

/** Groups: by section in "Todos"; by subgroup within a section (in subgroup order). */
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
