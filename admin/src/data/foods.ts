import { FOODS } from "@/content/foods.generated";
import type { Category, Role } from "@/domain/food";

/**
 * The app's catalog (src/content/foods.generated.ts, generated from content/foods), only to name
 * the ids the database stores. The database has no foreign key to foods: an id no longer in the
 * catalog shows as is, marked "fora do catálogo".
 */

export interface CatalogFood {
  id: string;
  name: string;
  category: Category;
  role: Role;
}

export const CATALOG: readonly CatalogFood[] = FOODS.map((f) => ({
  id: f.id,
  name: f.name.pt,
  category: f.category,
  role: f.role,
}));

const BY_ID: ReadonlyMap<string, CatalogFood> = new Map(CATALOG.map((f) => [f.id, f]));

export function catalogFood(id: string): CatalogFood | undefined {
  return BY_ID.get(id);
}

/** The Portuguese name, or the id itself if it's no longer in the catalog. */
export function foodName(id: string): string {
  return BY_ID.get(id)?.name ?? id;
}
