import { RECIPE_LIMITS } from "./contracts/recipe";
import type { FoodIndex } from "./food";
import { isLightMeal, type Meal } from "./meals";
import { isAllowed, type Equipment, type Restrictions } from "./preferences";
import { servesLightMeal } from "./recipe-base";
import { fitProtein, kitchenGrams, proteinPerServingOf, type Ingredient } from "./recipe-fit";
import { RECIPE_TARGET_ACCEPT } from "./recipe-options";
import { servingMaxGrams } from "./serving-limits";

/**
 * Recipe library: before calling the model, the app looks for an already generated recipe that
 * suits the person and readjusts it to their servings and protein. Steps have no quantities (a
 * prompt rule), so changing the grams doesn't break the recipe. Protein is still computed by the
 * app from the catalog.
 */

/** An original recipe (model-generated or pre-generated) that may be served to another person. */
export interface LibraryRecipe {
  id: string;
  meal: Meal;
  locale: "pt" | "en";
  preWorkout: boolean;
  postWorkout: boolean;
  servings: number;
  prepMinutes: number;
  /** The equipment it was generated with (empty = no cooking). */
  equipment: readonly Equipment[];
  ingredients: readonly Ingredient[];
}

/** The person's request, resolved by the pipeline (meal, target, equipment, restrictions). */
export interface LibraryNeed {
  meal: Meal;
  locale: "pt" | "en";
  preWorkout: boolean;
  postWorkout: boolean;
  maxMinutes: number;
  servings: number;
  /** The equipment for this recipe (empty = "Sem cozinhar"). */
  equipment: readonly Equipment[];
  /** Protein per serving to reach (the meal target or the chosen one). */
  targetG: number;
  restrictions: Restrictions;
  /** The foods the person chose: the recipe must have all of them. */
  chosenIds: readonly string[];
  /** The foods the person likes (they come first). */
  liked: ReadonlySet<string>;
  /**
   * Protein sources the recipe can't have (full day: those of the other meals). With no alternative
   * in the library, it goes to the model, which uses the day's base (already without repeats).
   */
  avoid?: ReadonlySet<string>;
  /** Original recipes the person has already seen (the history): never repeated. */
  seen: ReadonlySet<string>;
  foods: FoodIndex;
}

/** A library recipe ready to serve: the original and the readjusted ingredients. */
export interface LibraryPick {
  recipe: LibraryRecipe;
  ingredients: Ingredient[];
  proteinPerServingG: number;
}

/**
 * Does the recipe suit the person? Everything that is absolute: meal and locale, workout context,
 * time, equipment (only what the person has), restrictions (every ingredient, pantry included),
 * chosen foods present and ingredients still in the catalog.
 */
export function libraryRecipeFits(recipe: LibraryRecipe, need: LibraryNeed): boolean {
  if (recipe.meal !== need.meal || recipe.locale !== need.locale) return false;
  if (recipe.preWorkout !== need.preWorkout || recipe.postWorkout !== need.postWorkout)
    return false;
  if (recipe.prepMinutes > need.maxMinutes) return false;
  if (recipe.equipment.some((e) => !need.equipment.includes(e))) return false;
  const ids = new Set(recipe.ingredients.map((i) => i.foodId));
  if (need.chosenIds.some((id) => !ids.has(id))) return false;
  const light = isLightMeal(need.meal);
  return recipe.ingredients.every((i) => {
    const food = need.foods.get(i.foodId);
    if (food === undefined || !isAllowed(food, need.restrictions)) return false;
    // Whey only for who picked it (the same rule as the base)
    if (food.processing === "ultra" && !need.chosenIds.includes(food.id)) return false;
    // At a light meal, no plate-only protein (lentils at breakfast), unless the person chose it
    // (older library recipes may still have them)
    return (
      !light || food.role !== "protein" || servesLightMeal(food) || need.chosenIds.includes(food.id)
    );
  });
}

/**
 * Readjusts a recipe to the person's servings and protein: scales the grams to the requested
 * servings, adjusts the protein sources (`fitProtein`) and applies the same rules as a new recipe
 * (realistic amounts per serving, protein between 1 and 120 g and within 20% of the target).
 * Returns null if the recipe doesn't reach the target.
 */
export function adaptLibraryRecipe(
  recipe: LibraryRecipe,
  need: Pick<LibraryNeed, "servings" | "targetG" | "foods">,
): Omit<LibraryPick, "recipe"> | null {
  const scale = need.servings / recipe.servings;
  const scaled = recipe.ingredients.map((i) => ({
    foodId: i.foodId,
    grams:
      scale === 1 ? i.grams : kitchenGrams(i.foodId, i.grams * scale, need.servings, need.foods),
  }));
  const { ingredients } = fitProtein(scaled, need.servings, need.targetG, need.foods);
  for (const ingredient of ingredients) {
    const food = need.foods.get(ingredient.foodId);
    if (!food) return null;
    if (ingredient.grams / need.servings > servingMaxGrams(food)) return null;
  }
  const protein = proteinPerServingOf(ingredients, need.servings, need.foods);
  const { min, max } = RECIPE_LIMITS.proteinPerServing;
  if (protein < min || protein > max) return null;
  if (Math.abs(protein - need.targetG) > need.targetG * RECIPE_TARGET_ACCEPT) return null;
  return { ingredients, proteinPerServingG: protein };
}

/**
 * The best library recipe for the person, or null (goes to the model). Skips the ones already seen
 * and those that repeat a protein to avoid; among those that fit, prefers the ones with more liked
 * foods; among equally good ones, `random` picks (so two identical people don't always see the
 * same one).
 */
export function pickLibraryRecipe(
  candidates: readonly LibraryRecipe[],
  need: LibraryNeed,
  random: () => number = Math.random,
): LibraryPick | null {
  const score = (recipe: LibraryRecipe) =>
    recipe.ingredients.filter((i) => need.liked.has(i.foodId)).length;
  const repeats = (recipe: LibraryRecipe) =>
    recipe.ingredients.some(
      (i) => need.avoid?.has(i.foodId) && need.foods.get(i.foodId)?.role === "protein",
    );
  const ranked = candidates
    .filter((r) => !need.seen.has(r.id) && !repeats(r) && libraryRecipeFits(r, need))
    .map((recipe) => ({ recipe, score: score(recipe), tie: random() }))
    .sort((a, b) => b.score - a.score || a.tie - b.tie);
  for (const { recipe } of ranked) {
    const adapted = adaptLibraryRecipe(recipe, need);
    if (adapted) return { recipe, ...adapted };
  }
  return null;
}
