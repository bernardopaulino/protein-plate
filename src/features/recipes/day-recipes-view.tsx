import { ArrowRight, Clock, LoaderCircle, RefreshCw } from "lucide-react";
import { UiIcon } from "@/components/ui-icon";
import { getTranslations } from "next-intl/server";
import { ProteinNumber } from "@/components/protein/protein-number";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatKcal, kcalPerServingOf } from "@/domain/calories";
import { MEALS, type Meal } from "@/domain/meals";
import { formatProtein } from "@/domain/protein";
import { FOOD_INDEX, foodName, recipeFoods } from "@/content/catalog";
import { ApplyDay } from "./apply-day";
import { DayJobProgress } from "./day-job-progress";
import { MealGlyph } from "@/components/wheel/sector-glyph";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import type { StoredRecipe } from "@/domain/contracts/recipe";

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
 * The day as recipes: each one's protein and the total against the goal,
 * "Pôr o dia todo no meu dia" and, with "Calorias" on, calories per serving and for the day
 * (computed by the app).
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
  const td = await getTranslations("recipes.detail");
  const tc = await getTranslations("common");
  const tm = await getTranslations("meals");
  const lang = HTML_LANG[locale];
  const total = day.reduce((sum, d) => sum + d.recipe.proteinPerServingG, 0);
  const kcalOf = (recipe: StoredRecipe) =>
    kcalPerServingOf(recipe.ingredients, recipe.servings, FOOD_INDEX);
  const kcalTotal = showKcal ? day.reduce((sum, d) => sum + kcalOf(d.recipe), 0) : null;

  if (day.length === 0 && waiting.length === 0) {
    return (
      <div className="pb-8">
        <h1 className="text-2xl font-semibold lg:text-3xl">{t("title")}</h1>
        <p className="mt-4 text-muted">{t("empty")}</p>
        <Link className={cn(buttonVariants(), "mt-4")} href="/receitas/dia">
          {t("again")}
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold lg:text-3xl">{t("title")}</h1>
          <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>
        </div>
        <div className="self-start rounded-card border border-border bg-surface px-5 py-3 lg:self-auto">
          <p className="flex items-baseline gap-2">
            <span className="sr-only">{t("total")}:</span>
            <ProteinNumber value={total} size="xl" className="text-primary" />
            <span className="whitespace-nowrap text-muted tabular">
              {t("ofTarget", { target: formatProtein(dailyTargetG, lang) })}
            </span>
          </p>
          {kcalTotal !== null ? (
            <p className="mt-1 text-sm text-muted tabular">
              {t("kcalTotal", { kcal: formatKcal(kcalTotal, lang) })}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        {pending && waiting.length > 0 ? (
          <DayJobProgress jobId={pending.jobId} settled={day.length + failed.length} />
        ) : null}
        <p role="status" className="sr-only">
          {waiting.length > 0
            ? t("progress", {
                done: day.length,
                total: day.length + waiting.length + failed.length,
              })
            : ""}
        </p>
        <ol className="flex flex-col gap-3">
          {day.map(({ meal, recipe }) => {
            const foods = recipeFoods(recipe.ingredients).map((f) => foodName(f, locale));
            return (
              <li key={meal}>
                <Link
                  href={`/receitas/${recipe.id}`}
                  className="group flex gap-4 border-t-2 border-text pt-4 pb-2 transition-colors duration-200 hover:border-primary"
                >
                  <UiIcon name={`meal:${meal}`} className="self-start" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-display text-xl font-bold transition-colors duration-200 group-hover:text-primary">
                      {recipe.title}
                    </span>
                    <span className="flex items-center gap-2 text-sm font-semibold text-muted">
                      <MealGlyph meals={MEALS} meal={meal} className="size-5" />
                      {tm(meal)}
                    </span>
                    <span className="line-clamp-2 text-sm text-muted">{foods.join(" · ")}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      <span className="flex items-baseline gap-1.5">
                        <ProteinNumber value={recipe.proteinPerServingG} size="lg" />
                        <span className="text-muted">{td("perServing")}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Clock aria-hidden className="size-4" />
                        {td("time", { minutes: recipe.prepMinutes })}
                      </span>
                      {showKcal ? (
                        <span className="text-muted tabular">
                          {tc("kcal", { kcal: formatKcal(kcalOf(recipe), lang) })}
                        </span>
                      ) : null}
                      <span className="ml-auto inline-flex items-center gap-1 font-semibold text-primary">
                        {t("open")}
                        <ArrowRight
                          aria-hidden
                          className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        />
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
          {waiting.map((meal) => (
            <li
              key={meal}
              aria-busy="true"
              className="flex items-center gap-3 border-t-2 border-border pt-4 pb-2 text-muted"
            >
              <UiIcon name={`meal:${meal}`} />
              <span className="flex-1">{t("pending", { meal: tm(meal).toLowerCase() })}</span>
              <LoaderCircle
                aria-hidden
                className="size-5 animate-spin motion-reduce:animate-none"
              />
            </li>
          ))}
          {failed.map((meal) => (
            <li
              key={meal}
              className="flex flex-wrap items-center gap-3 rounded-card border border-dashed border-border p-4"
            >
              <UiIcon name={`meal:${meal}`} />
              <span className="flex-1">{t("failed", { meal: tm(meal).toLowerCase() })}</span>
              <Link
                className={buttonVariants({ variant: "secondary", size: "sm" })}
                href={{ pathname: "/receitas/nova", query: { refeicao: meal } }}
              >
                {t("retry")}
              </Link>
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          {waiting.length === 0 ? (
            <ApplyDay recipes={day.map(({ meal, recipe }) => ({ recipeId: recipe.id, meal }))} />
          ) : null}
          <Link
            className={cn(buttonVariants({ variant: "ghost" }), "self-start")}
            href="/receitas/dia"
          >
            <RefreshCw aria-hidden />
            {t("again")}
          </Link>
        </div>
      </div>
    </div>
  );
}
