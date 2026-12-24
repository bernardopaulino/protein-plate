import { RefreshCw } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { KcalDetails } from "@/components/protein/kcal-details";
import { ProteinNumber } from "@/components/protein/protein-number";
import { formatKcal, kcalPerServingOf } from "@/domain/calories";
import { EQUIPMENT } from "@/domain/preferences";
import { formatProtein } from "@/domain/protein";
import { FOOD_INDEX, foodName, recipeFoods } from "@/content/catalog";
import { reachesTarget } from "@/domain/suggestions";
import { MAX_MINUTES_OPTIONS } from "@/domain/recipe-options";
import { RecipeHero } from "./recipe-hero";
import { NO_EQUIPMENT } from "./recipe-start";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import type { StoredRecipe } from "@/domain/contracts/recipe";

/** A recipe: protein per serving, then the ingredients (with the pantry) and the steps. */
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

  const reaches = reachesTarget(recipe.proteinPerServingG, recipe.mealTargetG);

  return (
    <article className="grid grid-cols-1 gap-x-12 gap-y-8 pb-28 md:pb-12 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:items-start xl:gap-x-20">
      <div className="lg:sticky lg:top-24">
        <RecipeHero
          recipeId={recipe.id}
          recipeMeal={recipe.meal}
          title={recipe.title}
          short={!recipe.customTarget && !reaches}
        >
          <h1 className="text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.03em] lg:text-[2rem]">
            {recipe.title}
          </h1>
          <p className="mt-2 text-hero-muted">
            {[
              tm(recipe.meal),
              ...(recipe.postWorkout ? [t("postWorkout")] : []),
              t("time", { minutes: recipe.prepMinutes }),
              t("servings", { count: recipe.servings }),
            ].join(" · ")}
          </p>
          <p className="mt-5 flex flex-wrap items-baseline gap-x-3">
            <ProteinNumber
              value={recipe.proteinPerServingG}
              className="text-[4.5rem] leading-none font-semibold tracking-[-0.05em]"
              unitClassName="ml-1.5 text-[0.36em] tracking-normal text-hero-muted"
            />
            <span className="text-lg text-hero-muted">{t("perServing")}</span>
          </p>
          <p className="mt-3 font-semibold">
            {recipe.customTarget
              ? t("requested", { target: formatProtein(recipe.mealTargetG, lang) })
              : t(reaches ? "reaches" : "short", {
                  grams: formatProtein(recipe.proteinPerServingG, lang),
                  meal: tm(recipe.meal).toLowerCase(),
                  target: formatProtein(recipe.mealTargetG, lang),
                })}
          </p>
        </RecipeHero>
      </div>

      <div className="flex min-w-0 flex-col gap-10">
        <section aria-labelledby="ingredientes">
          <h2 id="ingredientes" className="text-sm font-semibold text-muted">
            {t("ingredients")}
          </h2>
          <ul className="mt-1 divide-y divide-border border-b border-border">
            {recipe.ingredients.map((i) => {
              const food = FOOD_INDEX.get(i.foodId);
              return (
                <li key={i.foodId} className="flex min-h-13 items-center justify-between gap-4">
                  {food && food.role !== "pantry" ? (
                    <Link
                      href={`/alimentos/${food.id}`}
                      className="flex min-h-13 flex-1 items-center text-lg font-semibold underline-offset-4 hover:underline"
                    >
                      {foodName(food, locale)}
                    </Link>
                  ) : (
                    <span className="text-lg font-semibold">
                      {food ? foodName(food, locale) : i.foodId}
                    </span>
                  )}
                  <span className="text-lg text-muted tabular">
                    {formatProtein(i.grams, lang)} g
                  </span>
                </li>
              );
            })}
          </ul>
          <KcalDetails title={tc("kcalTitle")} note={tc("kcalNote")}>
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
          <h2 id="passos" className="text-sm font-semibold text-muted">
            {t("steps")}
          </h2>
          {cookWith ? <p className="mt-2 text-muted">{cookWith}</p> : null}
          <ol className="mt-3 flex flex-col gap-5">
            {recipe.steps.map((step, index) => (
              <li key={index} className="flex gap-4 text-lg">
                <span className="w-5 shrink-0 font-display font-semibold text-primary tabular">
                  {index + 1}
                </span>
                <p className="max-w-prose">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="border-t border-border pt-2">
          {anotherHref ? (
            <Link
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline"
              href={anotherHref}
            >
              <RefreshCw aria-hidden className="size-5" />
              {t("another")}
            </Link>
          ) : null}
          <p className="mt-2 max-w-prose text-sm text-muted">{td("recipe")}</p>
        </div>
      </div>
    </article>
  );
}
