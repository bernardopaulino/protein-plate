import type { Ease } from "@/domain/food";
import type { FoodSection, FoodSubgroup } from "@/domain/food-groups";

/**
 * A catalog food as the browser receives it (see catalogItems). Deliberately compact: it ships in
 * the page HTML, 168 times.
 */
export interface CatalogItem {
  id: string;
  name: string;
  /** English name, normalized (search matches it too) */
  en: string;
  /** The default portion */
  portion: string;
  /** Protein in the default portion (computed by the app) */
  protein: number;
  /** Grams of protein per 100 kcal, one decimal place (0 if it has no calories) */
  density: number;
  /** Category, already translated */
  category: string;
  ease: Ease;
  /** Meals it fits: bit i is MEALS[i] */
  meals: number;
  subgroup: FoodSubgroup;
  /** For ties within a subgroup, the most used first */
  rank: number;
  /** Illustration: the file name in /images/foods, without extension */
  image: string;
}

/** The illustration of an index food. */
export function catalogImage(item: Pick<CatalogItem, "image">): string {
  return `/images/foods/${item.image}.webp`;
}

export interface CatalogGroup<Id extends string = string> {
  id: Id;
  title: string;
  image: string | undefined;
}

export interface CatalogSection extends CatalogGroup<FoodSection> {
  subgroups: CatalogGroup<FoodSubgroup>[];
}
