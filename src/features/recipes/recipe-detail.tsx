import { Clock, CookingPot, Users, Zap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { KcalDetails } from "@/components/protein/kcal-details";
import { ProteinNumber } from "@/components/protein/protein-number";
import { formatKcal, kcalPerServingOf } from "@/domain/calories";
import { EQUIPMENT } from "@/domain/preferences";
import { formatProtein } from "@/domain/protein";
import { FOOD_INDEX, foodName, recipeFoods } from "@/content/catalog";
import { reachesTarget } from "@/domain/suggestions";
import { MAX_MINUTES_OPTIONS } from "@/domain/recipe-options";
import { RecipeActions } from "./recipe-actions";
import { NO_EQUIPMENT } from "./recipe-start";
import { MealGlyph } from "@/components/wheel/sector-glyph";
import { MEALS } from "@/domain/meals";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import type { StoredRecipe } from "@/domain/contracts/recipe";

/** A recipe: protein per serving, ingredients (with the pantry), steps and actions. */
export async function RecipeDetail({ recipe, locale }: { recipe: StoredRecipe; locale: Locale }) {
  const t = await getTranslations("recipes.detail");
  const tm = await getTranslations("meals");
  const td = await getTranslations("disclaimer");
  const tc = await getTranslations("common");
  const tk = await getTranslations("onboarding.kitchen");
  const lang = HTML_LANG[locale];

  const chosen = recipeFoods(recipe.ingredients).map((f) => f.id);
  const maxMinutes =
    MAX_MINUTES_OPTIONS.find((m) => m >= recipe.prepMinutes) ?? MAX_MINUTES_OPTIONS[3];
  const anotherHref =
    chosen.length >= 2
      ? {
          pathname: "/receitas",
          query: {
            refeicao: recipe.meal,
            alimentos: chosen.slice(0, 6).join(","),
            tempo: String(maxMinutes),
            doses: String(recipe.servings),
            variante: String((recipe.variant % 3) + 1),
            ...(recipe.customTarget ? { proteina: String(Math.round(recipe.mealTargetG)) } : {}),
            ...(recipe.equipment
              ? {
                  equipamento:
                    recipe.equipment.length > 0 ? recipe.equipment.join(",") : NO_EQUIPMENT,
                }
              : {}),
          },
        }
      : null;

  // Recipes from before migration 0005 don't store the equipment
  const { equipment } = recipe;
  const cookWith =
    equipment === null
      ? null
      : equipment.length === 0
        ? t("noCooking")
        : t("cookWith", {
            list: EQUIPMENT.filter((e) => equipment.includes(e))
              .map((e) => tk(`equipmentNames.${e}`).toLowerCase())
              .join(", "),
          });

  return (
    <article className="mx-auto max-w-5xl pb-8">
      <h1 className="text-[2.25rem] leading-[1.02] font-semibold tracking-[-0.03em] sm:text-[3.25rem]">
        {recipe.title}
      </h1>
      <p className="mt-3 flex flex-wrap items-center gap-2 font-semibold text-muted">
        <MealGlyph meals={MEALS} meal={recipe.meal} className="size-5" />
        <span>{tm(recipe.meal)}</span>
        {recipe.postWorkout ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-[#1f1b16]">
            <Zap aria-hidden className="size-3.5" />
            {t("postWorkout")}
          </span>
        ) : null}
      </p>
      <p className="mt-3 max-w-prose text-lg text-muted">{recipe.summary}</p>

      <section className="mt-8 grid gap-4 border-y border-border py-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <p className="flex items-baseline gap-2">
          <ProteinNumber value={recipe.proteinPerServingG} size="hero" className="text-primary" />
          <span className="text-muted">{t("perServing")}</span>
        </p>
        <div className="flex flex-col gap-1 sm:pl-4">
          <p className="font-semibold">
            {recipe.customTarget
              ? t("requested", { target: formatProtein(recipe.mealTargetG, lang) })
              : t(
                  reachesTarget(recipe.proteinPerServingG, recipe.mealTargetG)
                    ? "reaches"
                    : "short",
                  {
                    grams: formatProtein(recipe.proteinPerServingG, lang),
                    meal: tm(recipe.meal).toLowerCase(),
                    target: formatProtein(recipe.mealTargetG, lang),
                  },
                )}
          </p>
          <p className="flex flex-wrap gap-4 text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-4" />
              {t("time", { minutes: recipe.prepMinutes })}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden className="size-4" />
              {t("servings", { count: recipe.servings })}
            </span>
            {cookWith ? (
              <span className="inline-flex items-center gap-1">
                <CookingPot aria-hidden className="size-4" />
                {cookWith}
              </span>
            ) : null}
          </p>
        </div>
      </section>

      <div className="mt-4">
        <RecipeActions
          recipeId={recipe.id}
          recipeMeal={recipe.meal}
          title={recipe.title}
          anotherHref={anotherHref}
        />
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_1.4fr]">
        <section aria-labelledby="ingredientes">
          <h2 id="ingredientes" className="text-lg font-bold">
            {t("ingredients")}
          </h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {recipe.ingredients.map((i) => {
              const food = FOOD_INDEX.get(i.foodId);
              return (
                <li key={i.foodId} className="flex items-center justify-between gap-3 py-3">
                  {food && food.role !== "pantry" ? (
                    <Link href={`/alimentos/${food.id}`} className="font-semibold hover:underline">
                      {foodName(food, locale)}
                    </Link>
                  ) : (
                    <span className="font-semibold">
                      {food ? foodName(food, locale) : i.foodId}
                    </span>
                  )}
                  <span className="text-muted tabular">{formatProtein(i.grams, lang)} g</span>
                </li>
              );
            })}
          </ul>
          <KcalDetails title={tc("kcalTitle")} note={tc("kcalNote")} className="mt-3">
            <p>
              {t("kcalPerServing", {
                kcal: formatKcal(
                  kcalPerServingOf(recipe.ingredients, recipe.servings, FOOD_INDEX),
                  lang,
                ),
              })}
            </p>
          </KcalDetails>
        </section>
        <section aria-labelledby="passos">
          <h2 id="passos" className="text-lg font-bold">
            {t("steps")}
          </h2>
          <ol className="mt-3 flex flex-col gap-3">
            {recipe.steps.map((step, index) => (
              <li key={index} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft font-display font-bold text-primary tabular">
                  {index + 1}
                </span>
                <p className="pt-1">{step}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <p className="mt-8 rounded-card bg-primary-soft p-4 text-sm">{td("recipe")}</p>
    </article>
  );
}
