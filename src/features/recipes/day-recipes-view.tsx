import { LoaderCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { ProteinNumber } from "@/components/protein/protein-number";
import { RecipeRow } from "@/components/protein/recipe-row";
import { buttonVariants } from "@/components/ui/button";
import { FOOD_INDEX } from "@/content/catalog";
import { formatKcal, kcalPerServingOf } from "@/domain/calories";
import type { StoredRecipe } from "@/domain/contracts/recipe";
import type { Meal } from "@/domain/meals";
import { formatProtein } from "@/domain/protein";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { ApplyDay } from "./apply-day";
import { DayJobProgress } from "./day-job-progress";
import { WHOLE_DAY } from "./recipe-request";

export interface DayRecipesViewProps {
  locale: Locale;
  /** One recipe per meal, in day order */
  day: { meal: Meal; recipe: StoredRecipe }[];
  /** Meals whose recipe failed (they get "Gerar só esta") */
  failed: Meal[];
  /** Meals still being generated, with the job to follow (after "Gerar o meu dia") */
  pending?: { jobId: string; meals: Meal[] };
  dailyTargetG: number;
  showKcal: boolean;
}

/**
 * The day as recipes: the total against the goal and "Pôr o dia todo no meu dia" in the block, one
 * line per recipe below. With "Calorias" on, calories per serving and for the day (computed by the
 * app).
 */
export async function DayRecipesView({
  locale,
  day,
  failed,
  pending,
  dailyTargetG,
  showKcal,
}: DayRecipesViewProps) {
  const waiting = pending?.meals ?? [];
  const t = await getTranslations("recipes.dayView");
  const tr = await getTranslations("recipes");
  const td = await getTranslations("recipes.detail");
  const tc = await getTranslations("common");
  const tm = await getTranslations("meals");
  const lang = HTML_LANG[locale];
  const total = day.reduce((sum, d) => sum + d.recipe.proteinPerServingG, 0);
  const kcalOf = (recipe: StoredRecipe) =>
    kcalPerServingOf(recipe.ingredients, recipe.servings, FOOD_INDEX);
  const again = { pathname: "/receitas", query: { refeicao: WHOLE_DAY } };
  const nothing = day.length === 0 && waiting.length === 0;

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-6 pb-24 md:pb-12 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:items-start xl:gap-x-20">
      <ScreenHero className="lg:sticky lg:top-24">
        <HeroBar back={{ href: "/receitas", label: tr("title") }} />
        <h1 className="text-2xl font-semibold tracking-[-0.03em]">{t("title")}</h1>
        {nothing ? (
          <>
            <p className="mt-2 text-hero-muted">{t("empty")}</p>
            <Link
              className={buttonVariants({ variant: "hero", size: "lg", className: "mt-5 w-full" })}
              href={again}
            >
              {t("again")}
            </Link>
          </>
        ) : (
          <>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3">
              <span className="sr-only">{t("total")}:</span>
              <ProteinNumber
                value={total}
                className="text-[4.5rem] leading-none font-semibold tracking-[-0.05em]"
                unitClassName="ml-1.5 text-[0.36em] tracking-normal text-hero-muted"
              />
              <span className="text-lg text-hero-muted tabular">
                {t("ofTarget", { target: formatProtein(dailyTargetG, lang) })}
              </span>
            </p>
            {showKcal ? (
              <p className="mt-1 text-hero-muted tabular">
                {t("kcalTotal", {
                  kcal: formatKcal(
                    day.reduce((sum, d) => sum + kcalOf(d.recipe), 0),
                    lang,
                  ),
                })}
              </p>
            ) : null}
            <p role="status" className="mt-5 text-hero-muted empty:hidden">
              {waiting.length > 0
                ? t("progress", {
                    done: day.length,
                    total: day.length + waiting.length + failed.length,
                  })
                : null}
            </p>
            {waiting.length === 0 ? (
              <ApplyDay recipes={day.map(({ meal, recipe }) => ({ recipeId: recipe.id, meal }))} />
            ) : null}
          </>
        )}
      </ScreenHero>

      {pending && waiting.length > 0 ? (
        <DayJobProgress jobId={pending.jobId} settled={day.length + failed.length} />
      ) : null}
      {nothing ? null : (
        <div>
          <ol aria-label={t("recipes")} className="divide-y divide-border border-b border-border">
            {day.map(({ meal, recipe }) => (
              <li key={meal}>
                <RecipeRow
                  href={`/receitas/${recipe.id}`}
                  title={recipe.title}
                  detail={[
                    tm(meal),
                    td("time", { minutes: recipe.prepMinutes }),
                    ...(showKcal ? [tc("kcal", { kcal: formatKcal(kcalOf(recipe), lang) })] : []),
                  ].join(" · ")}
                  protein={recipe.proteinPerServingG}
                />
              </li>
            ))}
            {waiting.map((meal) => (
              <li
                key={meal}
                aria-busy="true"
                className="flex min-h-20 items-center gap-4 py-4 text-muted"
              >
                <span className="flex-1">{t("pending", { meal: tm(meal).toLowerCase() })}</span>
                <LoaderCircle
                  aria-hidden
                  className="size-5 animate-spin motion-reduce:animate-none"
                />
              </li>
            ))}
            {failed.map((meal) => (
              <li key={meal} className="flex min-h-20 flex-wrap items-center gap-3 py-4">
                <span className="flex-1">{t("failed", { meal: tm(meal).toLowerCase() })}</span>
                <Link
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                  href={{ pathname: "/receitas", query: { refeicao: meal } }}
                >
                  {t("retry")}
                </Link>
              </li>
            ))}
          </ol>
          {waiting.length === 0 ? (
            <Link
              href={again}
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
            >
              {t("again")}
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}
