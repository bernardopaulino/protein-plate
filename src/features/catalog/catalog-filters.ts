import type { FoodSection } from "@/domain/food-groups";
import { isOneOf } from "@/domain/one-of";
import { normalizeSearch } from "@/lib/search";
import type { CatalogGroup, CatalogItem, CatalogSection } from "./catalog-types";

/*
 * The catalog rules, without React: search, groups (by subgroup within a section, by section in
 * "Todos"), always with the most protein first, and the section saved in the session.
 */

export type SectionFilter = FoodSection | "all";

/** The chosen section, saved in the session: back from the detail page, the catalog is unchanged. */
export const STATE_KEY = "protein-plate:catalog";

/** The saved section, if it is still valid (the value may be stale or corrupted). */
export function savedSection(
  saved: unknown,
  sectionIds: readonly FoodSection[],
): SectionFilter | null {
  return saved === "all" || isOneOf(sectionIds, saved) ? saved : null;
}

/** Each food's section, from its subgroup. */
export function sectionIndex(sections: readonly CatalogSection[]) {
  const by = new Map<string, FoodSection>();
  for (const s of sections) for (const g of s.subgroups) by.set(g.id, s.id);
  return (item: CatalogItem) => by.get(item.subgroup);
}

type SectionOf = ReturnType<typeof sectionIndex>;

/** How many foods each section (and "Todos") has. */
export function sectionCounts(items: readonly CatalogItem[], sectionOf: SectionOf) {
  const by = new Map<SectionFilter, number>([["all", items.length]]);
  for (const f of items) {
    const s = sectionOf(f);
    if (s) by.set(s, (by.get(s) ?? 0) + 1);
  }
  return by;
}

const byProtein = (a: CatalogItem, b: CatalogItem) => b.protein - a.protein;

/** Each food's search text: its name in both languages, normalized. */
export function searchIndex(items: readonly CatalogItem[]) {
  return new Map(items.map((f) => [f.id, `${normalizeSearch(f.name)} ${f.en}`]));
}

/** Everything that matches the search, in any section. */
export function searchItems(
  items: readonly CatalogItem[],
  index: ReadonlyMap<string, string>,
  query: string,
): CatalogItem[] {
  const q = normalizeSearch(query);
  return items.filter((f) => index.get(f.id)?.includes(q)).sort(byProtein);
}

export type ResultGroup = CatalogGroup & { items: CatalogItem[] };

/** Groups: by section in "Todos"; by subgroup within a section (in subgroup order). */
export function groupItems(
  items: readonly CatalogItem[],
  section: SectionFilter,
  sections: readonly CatalogSection[],
  sectionOf: SectionOf,
): ResultGroup[] {
  const groups: ResultGroup[] =
    section === "all"
      ? sections.map((s) => ({
          ...s,
          items: items.filter((f) => sectionOf(f) === s.id).sort(byProtein),
        }))
      : (sections.find((s) => s.id === section)?.subgroups ?? []).map((g) => ({
          ...g,
          items: items
            .filter((f) => f.subgroup === g.id)
            .sort((a, b) => byProtein(a, b) || b.rank - a.rank || a.id.localeCompare(b.id)),
        }));
  return groups.filter((g) => g.items.length > 0);
}
