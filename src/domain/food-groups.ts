import type { Category, Food } from "./food";

/**
 * Groups and subgroups for picking foods (welcome form and recipes). Subgroups are the level for
 * picking quickly ("Aves" picks chicken, turkey and duck); the foods sit inside them for
 * fine-tuning. The pantry (olive oil, spices) is left out.
 */
export const FOOD_SECTIONS = ["protein", "carb", "fruit", "vegetable", "nuts"] as const;
export type FoodSection = (typeof FOOD_SECTIONS)[number];

export const FOOD_SUBGROUPS = [
  { id: "aves", section: "protein" },
  { id: "carne", section: "protein" },
  { id: "peixe", section: "protein" },
  { id: "conservas", section: "protein" },
  { id: "marisco", section: "protein" },
  { id: "ovos", section: "protein" },
  { id: "leite-iogurtes", section: "protein" },
  { id: "queijos", section: "protein" },
  { id: "leguminosas", section: "protein" },
  { id: "soja", section: "protein" },
  { id: "pao", section: "carb" },
  { id: "arroz-massa", section: "carb" },
  { id: "cereais", section: "carb" },
  { id: "tuberculos", section: "carb" },
  { id: "fruta-dia", section: "fruit" },
  { id: "frutos-vermelhos", section: "fruit" },
  { id: "fruta-verao", section: "fruit" },
  { id: "fruta-outras", section: "fruit" },
  { id: "folhas", section: "vegetable" },
  { id: "couves", section: "vegetable" },
  { id: "salada", section: "vegetable" },
  { id: "cozinhar", section: "vegetable" },
  { id: "frutos-secos", section: "nuts" },
  { id: "amendoim", section: "nuts" },
  { id: "sementes", section: "nuts" },
] as const satisfies readonly { id: string; section: FoodSection }[];

export type FoodSubgroup = (typeof FOOD_SUBGROUPS)[number]["id"];

const SECTION_OF = new Map<FoodSubgroup, FoodSection>(FOOD_SUBGROUPS.map((g) => [g.id, g.section]));

/** Default subgroup for each category (a new food lands here with nothing else to do). */
const BY_CATEGORY: Record<Exclude<Category, "despensa">, FoodSubgroup> = {
  carne: "carne",
  peixe: "peixe",
  conservas: "conservas",
  marisco: "marisco",
  ovos: "ovos",
  laticinios: "leite-iogurtes",
  suplementos: "leite-iogurtes",
  leguminosas: "leguminosas",
  soja: "soja",
  cereais: "cereais",
  tuberculos: "tuberculos",
  fruta: "fruta-dia",
  legumes: "cozinhar",
  "frutos-secos": "frutos-secos",
  sementes: "sementes",
};

/** Exceptions to the category's subgroup. */
const BY_ID: Record<string, FoodSubgroup> = {
  // meat
  "peito-frango": "aves",
  "coxa-frango": "aves",
  "peito-peru": "aves",
  "carne-picada-peru": "aves",
  "peito-pato": "aves",
  // dairy
  "queijo-fresco": "queijos",
  requeijao: "queijos",
  "queijo-cottage": "queijos",
  "queijo-flamengo": "queijos",
  ricota: "queijos",
  "mozzarella-fresca": "queijos",
  "queijo-sao-jorge": "queijos",
  parmesao: "queijos",
  "queijo-cabra-curado": "queijos",
  // grains
  "pao-integral": "pao",
  "pao-mistura": "pao",
  "pao-centeio": "pao",
  "broa-milho": "pao",
  "arroz-branco": "arroz-massa",
  "arroz-integral": "arroz-massa",
  "massa-trigo": "arroz-massa",
  "massa-integral": "arroz-massa",
  // fruit
  morangos: "frutos-vermelhos",
  mirtilos: "frutos-vermelhos",
  framboesas: "frutos-vermelhos",
  cerejas: "frutos-vermelhos",
  uvas: "fruta-verao",
  manga: "fruta-verao",
  ananas: "fruta-verao",
  pessego: "fruta-verao",
  melao: "fruta-verao",
  melancia: "fruta-verao",
  figos: "fruta-verao",
  ameixas: "fruta-verao",
  roma: "fruta-outras",
  tamaras: "fruta-outras",
  abacate: "fruta-outras",
  // vegetables
  alface: "folhas",
  rucula: "folhas",
  espinafres: "folhas",
  brocolos: "couves",
  "couve-flor": "couves",
  "couve-portuguesa": "couves",
  "couve-kale": "couves",
  "couve-bruxelas": "couves",
  tomate: "salada",
  pepino: "salada",
  pimento: "salada",
  cenoura: "salada",
  beterraba: "salada",
  cebola: "salada",
  // nuts
  amendoim: "amendoim",
  "manteiga-amendoim": "amendoim",
};

/** A food's subgroup (null for the pantry). */
export function foodSubgroup(food: Pick<Food, "id" | "category">): FoodSubgroup | null {
  if (food.category === "despensa") return null;
  return BY_ID[food.id] ?? BY_CATEGORY[food.category];
}

export function subgroupSection(subgroup: FoodSubgroup): FoodSection {
  // SECTION_OF is built from FOOD_SUBGROUPS, the list FoodSubgroup comes from: every id is there
  return SECTION_OF.get(subgroup)!;
}

export interface SubgroupFoods {
  id: FoodSubgroup;
  foods: Food[];
}

/**
 * A section's foods, by subgroup and in FOOD_SUBGROUPS order (within each, the most used first).
 * Subgroups with no foods (for a vegetarian, for example) don't appear.
 */
export function groupFoods(foods: readonly Food[], section: FoodSection): SubgroupFoods[] {
  const by = new Map<FoodSubgroup, Food[]>();
  for (const food of foods) {
    const subgroup = foodSubgroup(food);
    if (!subgroup || subgroupSection(subgroup) !== section) continue;
    by.set(subgroup, [...(by.get(subgroup) ?? []), food]);
  }
  return FOOD_SUBGROUPS.flatMap((g) => {
    const list = g.section === section ? by.get(g.id) : undefined;
    if (!list) return [];
    list.sort((a, b) => b.exampleRank - a.exampleRank || a.id.localeCompare(b.id));
    return [{ id: g.id, foods: list }];
  });
}

export type Selection = "all" | "some" | "none";

/** How many of a group's foods are chosen (for the "Todos" button). */
export function selectionOf(ids: readonly string[], chosen: ReadonlySet<string>): Selection {
  const n = ids.filter((id) => chosen.has(id)).length;
  return n === 0 ? "none" : n === ids.length ? "all" : "some";
}

/** Toggles a whole group: if it was all chosen, removes it; otherwise adds what is missing. */
export function toggleAll(chosen: readonly string[], ids: readonly string[]): string[] {
  const set = new Set(chosen);
  if (selectionOf(ids, set) === "all") return chosen.filter((id) => !ids.includes(id));
  return [...chosen, ...ids.filter((id) => !set.has(id))];
}

export interface LikedSummary {
  /** Chose everything they can eat. */
  everything: boolean;
  /** Fully chosen subgroups. */
  groups: FoodSubgroup[];
  /** The other chosen foods (from partly chosen subgroups). */
  foods: string[];
}

/** Readable summary of what the person chose: "Como de tudo", whole groups and the rest. */
export function summarizeLiked(liked: readonly string[], allowed: readonly Food[]): LikedSummary {
  const chosen = new Set(liked);
  const everything = allowed.length > 0 && allowed.every((f) => chosen.has(f.id));
  const groups: FoodSubgroup[] = [];
  const foods: string[] = [];
  for (const section of FOOD_SECTIONS) {
    for (const g of groupFoods(allowed, section)) {
      const ids = g.foods.map((f) => f.id);
      const state = selectionOf(ids, chosen);
      if (state === "all") groups.push(g.id);
      else if (state === "some") foods.push(...ids.filter((id) => chosen.has(id)));
    }
  }
  return { everything, groups, foods };
}
