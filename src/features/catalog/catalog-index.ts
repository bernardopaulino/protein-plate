import type { UiIconName } from "@/components/ui-icon";
import "server-only";
import { proteinPer100Kcal } from "@/domain/calories";
import { defaultPortion, type Category } from "@/domain/food";
import {
  FOOD_SECTIONS,
  FOOD_SUBGROUPS,
  foodSubgroup,
  type FoodSection,
  type FoodSubgroup,
} from "@/domain/food-groups";
import { MEALS } from "@/domain/meals";
import type { Locale } from "@/i18n/routing";
import { LISTED_FOODS, defaultPortionProtein, foodName, portionLabel } from "@/content/catalog";
import { normalizeSearch } from "@/lib/search";
import type { CatalogItem, CatalogSection } from "./catalog-types";

/**
 * The catalog index for the browser: only what the cards, search and filters use, already
 * translated and with protein computed here (the full food table never reaches the client). In
 * content/foods order, which is how the catalog has always broken ties.
 */
export function catalogItems(
  locale: Locale,
  categoryLabel: (c: Category) => string,
): CatalogItem[] {
  return LISTED_FOODS.flatMap((food) => {
    const subgroup = foodSubgroup(food);
    if (!subgroup) return [];
    return [
      {
        id: food.id,
        name: foodName(food, locale),
        en: normalizeSearch(food.name.en),
        portion: portionLabel(defaultPortion(food), locale),
        protein: defaultPortionProtein(food),
        density: Math.round((proteinPer100Kcal(food) ?? 0) * 10) / 10,
        category: categoryLabel(food.category),
        ease: food.ease,
        meals: MEALS.reduce(
          (bits, meal, i) => (food.moments.includes(meal) ? bits | (1 << i) : bits),
          0,
        ),
        subgroup,
        rank: food.exampleRank,
      },
    ];
  });
}

/** The 5 sections and their subgroups, in form order, with name and icon. */
export function catalogSections(
  sectionLabel: (s: FoodSection) => string,
  subgroupLabel: (s: FoodSubgroup) => string,
): CatalogSection[] {
  const sectionIcon = {
    protein: "group:aves",
    carb: "group:pao",
    fruit: "group:fruta-dia",
    vegetable: "group:couves",
    nuts: "group:frutos-secos",
  } as const satisfies Record<FoodSection, UiIconName>;
  return FOOD_SECTIONS.map((id) => ({
    id,
    title: sectionLabel(id),
    icon: sectionIcon[id],
    subgroups: FOOD_SUBGROUPS.filter((g) => g.section === id).map((g) => ({
      id: g.id,
      title: subgroupLabel(g.id),
      icon: `group:${g.id}`,
    })),
  }));
}
