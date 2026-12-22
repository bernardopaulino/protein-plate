import { defaultPortion, type Food } from "./food";
import { MAIN_MEALS, isLightMeal, type Meal } from "./meals";

/** Max foods the person picks for a recipe (the app fills in the rest). */
export const RECIPE_MAX_CHOSEN = 6;

/** The food suits some light meal (breakfast, mid-morning, afternoon snack, supper). */
export const servesLightMeal = (f: Pick<Food, "moments">) => f.moments.some(isLightMeal);

const SNACKS: ReadonlySet<Meal> = new Set(["meio-da-manha", "lanche", "ceia"]);
/** The food suits a snack (mid-morning, afternoon snack, supper). */
const servesSnack = (f: Pick<Food, "moments">) => f.moments.some((m) => SNACKS.has(m));

/** "Plate" carbs (grains, bread, potatoes), not fruit. */
const isStarch = (f: Food) => f.role === "carb" && f.category !== "fruta";
/** Before a workout: easily digested protein (low fat, not much preparation). */
const isLightProtein = (f: Food) => f.role === "protein" && f.ease <= 2 && f.fatPer100g <= 10;

/** The most protein a food gives in one serving (3 usual portions, the recipe limit). */
export const proteinReach = (f: Food) => (3 * defaultPortion(f).grams * f.proteinPer100g) / 100;

/** The most protein these foods give together in one serving. */
export const proteinReachOf = (foods: readonly Food[]) =>
  foods.reduce((sum, f) => sum + proteinReach(f), 0);

/**
 * Boiled in water (rice, pasta, quinoa, dried legumes): without a stove or microwave, the app
 * doesn't pick them to complete the base (an "airfryer only" recipe with pot-boiled rice won't do).
 */
export const needsBoiling = (f: Food) =>
  f.ease > 1 &&
  ((f.category === "cereais" && f.weightBasis === "raw") || f.category === "leguminosas");

/** Below this share of the target, the base adds another protein source (if there is room). */
const REACH_MIN = 0.85;

export interface RecipeBaseInput {
  meal: Meal;
  /** What the person chose (may be nothing). */
  chosen: readonly Food[];
  /** The foods the person can eat (pantry already left out). */
  foods: readonly Food[];
  /** The ones the person likes (welcome form): they come first. */
  preferred: ReadonlySet<string>;
  preWorkout: boolean;
  /** To vary the base between requests (integer ≥ 0). */
  seed: number;
  /** "Sem cozinhar": the app only fills in with foods eaten without preparation (ease 1). */
  noCooking?: boolean;
  /** Has a stove or microwave (can boil water); otherwise the app skips foods that need boiling. */
  canBoil?: boolean;
  /** Protein sources to avoid if there are others (full day: a different protein per meal). */
  avoid?: ReadonlySet<string>;
  /**
   * Protein per serving to reach: when the app picks the protein, it prefers sources that get there
   * in realistic amounts and, if none gets there alone, adds another.
   */
  targetG?: number;
}

/**
 * A recipe's base: what the person chose, completed by the app with whatever is missing to make a
 * meal (a protein source; carbs; vegetables at lunch and dinner). It picks first among the foods
 * the person likes that suit the meal; the seed varies the choice.
 *
 * What the app adds always suits the meal: first that meal's foods (`moments`) with any of the
 * filters, only then those of another light meal (snacks before breakfast) and, only at lunch and
 * dinner, any food. At a light meal the app never adds a plate-only food (chicken at breakfast):
 * if none reaches the target alone, it adds two from the meal. What the person chose always stays,
 * even if it isn't from the meal (decided on 2026-11-08).
 */
export function recipeBase(input: RecipeBaseInput): Food[] {
  const base = [...input.chosen];
  const main = MAIN_MEALS.has(input.meal);
  let turn = 0;

  // The meal itself; then the snacks (mid-morning, afternoon snack, supper); then breakfast;
  // only lunch and dinner accept any food
  const tiers: ((f: Food) => boolean)[] = [
    (f) => f.moments.includes(input.meal),
    ...(isLightMeal(input.meal) ? [servesSnack, servesLightMeal] : [() => true]),
  ];

  const pick = (...filters: ((f: Food) => boolean)[]) => {
    const taken = new Set(base.map((f) => f.id));
    for (const tier of tiers) {
      for (const filter of filters) {
        const all = input.foods.filter(
          (f) =>
            !taken.has(f.id) &&
            tier(f) &&
            filter(f) &&
            (!input.noCooking || f.ease === 1) &&
            (input.canBoil !== false || !needsBoiling(f)),
        );
        const fresh = all.filter((f) => !input.avoid?.has(f.id));
        const pool = fresh.length > 0 ? fresh : all;
        const liked = pool.filter((f) => input.preferred.has(f.id));
        const options = (liked.length > 0 ? liked : pool).sort(
          (a, b) => b.exampleRank - a.exampleRank || a.id.localeCompare(b.id),
        );
        if (options.length > 0) {
          const food = options[(input.seed + turn * 7) % options.length]!;
          turn += 1;
          base.push(food);
          return;
        }
      }
    }
  };

  const has = (test: (f: Food) => boolean) => base.some(test);

  const target = input.targetG ?? 0;
  const reach = () => proteinReachOf(base.filter((f) => f.role === "protein"));
  const protein = (f: Food) => f.role === "protein";
  const reaches = (needed: number) => (f: Food) => protein(f) && proteinReach(f) >= needed;
  const room = () => base.length < RECIPE_MAX_CHOSEN;

  // If the person chose the proteins, the app respects that (it only adjusts the amounts later)
  const appPicksProtein = !has(protein);
  if (appPicksProtein) {
    const light = (f: Food) => isLightProtein(f) && proteinReach(f) >= target;
    if (input.preWorkout) pick(light, isLightProtein, reaches(target), protein);
    else pick(reaches(target), protein);
  }
  // The protein the app picked doesn't reach the target (no cooking, vegan): add another
  if (appPicksProtein && target > 0 && reach() < target * REACH_MIN && room()) {
    pick(reaches(target - reach()), protein);
  }
  // Protein always goes in; sides only if there is room
  if (main) {
    if (room() && !has(isStarch)) pick(isStarch);
    if (room() && !has((f) => f.role === "vegetable")) pick((f) => f.role === "vegetable");
  } else if (room() && !has((f) => f.role === "carb")) {
    pick((f) => f.role === "carb");
  }
  return base;
}
