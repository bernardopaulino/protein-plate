import { FOODS } from "@/content/foods.generated";
import { indexFoods } from "@/domain/food";
import { MEALS } from "@/domain/meals";
import { itemProtein } from "@/domain/protein";
import { icon } from "../ui/charts";
import { foodName } from "../data/foods";
import { agoLabel, counted, dayLabel, grams, num } from "../format";
import { escapeHtml } from "../ui/html";
import { mealLabel } from "../labels";
import { recipeHref } from "./recipes";
import { HISTORY_LIMIT, SAVED_LIMIT, type UserDetail } from "../data/users";
import { card, cardMeta, note } from "../ui/components";

/** Cards for the detail page's "Dia e receitas" tab: the day, requested and saved recipes. */

const FOOD_INDEX = indexFoods(FOODS);

export function savedCard(u: UserDetail): string {
  const body =
    u.saved.length === 0
      ? note("Sem receitas guardadas.")
      : `<ul class="short-list">${u.saved
          .map(
            (r) =>
              `<li><a href="${escapeHtml(recipeHref(r.id))}"><span class="short-main"><span class="short-title">${escapeHtml(r.title)}</span><span class="short-sub">${escapeHtml(mealLabel(r.meal))} · ${escapeHtml(grams(r.proteinPerServingG))} por dose · guardada a ${escapeHtml(dayLabel(r.savedAt, true))}</span></span>${icon("arrow-right")}</a></li>`,
          )
          .join(
            "",
          )}</ul>${u.savedTotal > u.saved.length ? `<p class="card-foot">As ${num(SAVED_LIMIT)} mais recentes de ${num(u.savedTotal)}.</p>` : ""}`;
  return card({
    id: "ficha-receitas",
    title: "Receitas guardadas",
    aside: cardMeta(counted(u.savedTotal, "receita", "receitas")),
    body,
    flush: u.saved.length > 0,
  });
}

const MEAL_ORDER = new Map<string, number>(MEALS.map((m, i) => [m, i]));

/** The person's saved day: the meals, the foods and each meal's protein (computed by the app). */
export function dayCard(u: UserDetail, now: number): string {
  if (u.dayItems.length === 0 && u.mealRecipes.length === 0) {
    return card({ id: "ficha-dia", title: "O dia", body: note("Sem dia guardado.") });
  }
  const byMeal = new Map<string, typeof u.dayItems>();
  for (const item of u.dayItems) {
    byMeal.set(item.meal, [...(byMeal.get(item.meal) ?? []), item]);
  }
  const recipeByMeal = new Map(u.mealRecipes.map((m) => [m.meal, m]));
  const meals = [...new Set([...byMeal.keys(), ...recipeByMeal.keys()])].sort(
    (a, b) => (MEAL_ORDER.get(a) ?? 99) - (MEAL_ORDER.get(b) ?? 99),
  );
  let total = 0;
  const rows = meals
    .map((meal) => {
      const items = byMeal.get(meal) ?? [];
      const recipe = recipeByMeal.get(meal);
      // As the app counts it: the recipe, when the meal has one, in place of its foods
      const protein =
        recipe?.proteinPerServingG ?? items.reduce((sum, i) => sum + itemProtein(i, FOOD_INDEX), 0);
      total += protein;
      const text = recipe
        ? `Receita: <a href="${escapeHtml(recipeHref(recipe.recipeId))}">${escapeHtml(recipe.title)}</a>`
        : items
            .map((i) => `${escapeHtml(num(i.count))} × ${escapeHtml(foodName(i.foodId))}`)
            .join(", ");
      return `<li><span class="meal-name">${escapeHtml(mealLabel(meal))}</span><span class="meal-protein">${escapeHtml(grams(protein))}</span><span class="meal-items">${text}</span></li>`;
    })
    .join("");
  const target = u.profile?.dailyTargetG ?? null;
  return card({
    id: "ficha-dia",
    title: "O dia",
    aside: cardMeta(
      `${grams(total)}${target ? ` de ${grams(target)}` : ""} · mudado ${agoLabel(u.dayUpdatedAt ?? now, now)}`,
    ),
    body: `<ul class="meal-list">${rows}</ul>`,
    flush: true,
  });
}

export function historyCard(u: UserDetail): string {
  const body =
    u.history.length === 0
      ? note("Ainda não pediu receitas.")
      : `<ul class="short-list">${u.history
          .map(
            (r) =>
              `<li><a href="${escapeHtml(recipeHref(r.id))}"><span class="short-main"><span class="short-title">${escapeHtml(r.title)}</span><span class="short-sub">${escapeHtml(mealLabel(r.meal))} · ${escapeHtml(grams(r.proteinPerServingG))} por dose · pedida a ${escapeHtml(dayLabel(r.requestedAt, true))}</span></span>${icon("arrow-right")}</a></li>`,
          )
          .join(
            "",
          )}</ul>${u.historyTotal > u.history.length ? `<p class="card-foot">As ${num(HISTORY_LIMIT)} mais recentes de ${num(u.historyTotal)}.</p>` : ""}`;
  return card({
    id: "ficha-pedidas",
    title: "Receitas pedidas",
    aside: cardMeta(counted(u.historyTotal, "receita", "receitas")),
    body,
    flush: u.history.length > 0,
  });
}
