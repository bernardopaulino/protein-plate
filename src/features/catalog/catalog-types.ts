import type { UiIconName } from "@/components/ui-icon";
import type { FoodSection, FoodSubgroup } from "@/domain/food-groups";

/**
 * A catalog food as the browser receives it (see catalogItems). Deliberately compact: it ships in
 * the page HTML, 147 times.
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
  subgroup: FoodSubgroup;
  /** For ties within a subgroup, the most used first */
  rank: number;
}

export interface CatalogGroup<Id extends string = string> {
  id: Id;
  title: string;
  icon: UiIconName;
}

export interface CatalogSection extends CatalogGroup<FoodSection> {
  subgroups: CatalogGroup<FoodSubgroup>[];
}
