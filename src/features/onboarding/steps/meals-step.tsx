"use client";

import { AnimatePresence, m } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { UI_IMAGES } from "@/content/food-images.generated";
import {
  DEFAULT_COMBINATIONS,
  MEALS,
  MEAL_COUNTS,
  mealTargets,
  sortMeals,
  type Meal,
  type MealCount,
} from "@/domain/meals";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { goalState, training } from "../draft";
import { OptionCard } from "@/components/option-card";
import { Illustration, Segmented } from "../ui";
import { Section, StepHeader, type StepProps } from "./step-parts";

/* ------------------------------------------------------------------ 2. Refeições */

export function MealsStep({ draft, update }: StepProps) {
  const t = useTranslations("onboarding.meals");
  const tm = useTranslations("meals");
  const lang = HTML_LANG[useLocale() as Locale];
  const target = goalState(draft).target ?? 0;
  const { preWorkoutMeal, postWorkoutMeal } = training(draft);
  const targets = mealTargets(target, draft.meals, postWorkoutMeal);
  const count = draft.meals.length as MealCount;

  const toggleMeal = (meal: Meal) => {
    const meals = draft.meals.includes(meal)
      ? draft.meals.filter((m) => m !== meal)
      : sortMeals([...draft.meals, meal]);
    update({ meals });
  };

  return (
    <div>
      <StepHeader title={t("title")} lead={t("lead")} />
      <Section title={t("count")}>
        <Segmented
          label={t("count")}
          layoutId="meal-count"
          options={MEAL_COUNTS}
          value={(MEAL_COUNTS as readonly number[]).includes(count) ? count : null}
          onChange={(n) => update({ meals: [...DEFAULT_COMBINATIONS[n]] })}
        />
      </Section>

      <Section title={t("which")}>
        <div role="group" aria-label={t("which")} className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {MEALS.map((meal) => {
            const on = draft.meals.includes(meal);
            return (
              <OptionCard
                key={meal}
                role="checkbox"
                compact
                selected={on}
                onSelect={() => toggleMeal(meal)}
                image={UI_IMAGES[`meal:${meal}`]}
                title={tm(meal)}
                detail={
                  on && target > 0
                    ? t("target", { grams: formatProtein(targets.get(meal) ?? 0, lang) })
                    : undefined
                }
              />
            );
          })}
        </div>
        {draft.meals.length < 2 ? (
          <p role="alert" className="mt-2 text-sm font-semibold">
            {t("min")}
          </p>
        ) : null}
      </Section>

      <Section title={t("trains")}>
        <Segmented
          label={t("trains")}
          layoutId="trains"
          options={["yes", "no"] as const}
          value={draft.trains ? "yes" : "no"}
          onChange={(v) => update({ trains: v === "yes" })}
          render={(v) => (v === "yes" ? t("yes") : t("no"))}
        />
        <AnimatePresence initial={false}>
          {draft.trains ? (
            <m.div
              key="training"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
              className="overflow-hidden"
            >
              <div className="grid gap-4 pt-4 sm:grid-cols-2">
                <TrainingPicker
                  title={t("pre")}
                  hint={t("preHint")}
                  image={UI_IMAGES["intensity:moderada"]}
                  meals={draft.meals}
                  value={preWorkoutMeal}
                  disabled={postWorkoutMeal}
                  noneLabel={t("none")}
                  onChange={(meal) => update({ preWorkoutMeal: meal })}
                />
                <TrainingPicker
                  title={t("post")}
                  hint={t("postHint")}
                  image={UI_IMAGES["misc:muscle"]}
                  meals={draft.meals}
                  value={postWorkoutMeal}
                  disabled={preWorkoutMeal}
                  noneLabel={t("none")}
                  onChange={(meal) =>
                    update({
                      postWorkoutMeal: meal,
                      // A mesma refeição não pode ser as duas: fica a pós-treino
                      ...(meal !== null && meal === draft.preWorkoutMeal
                        ? { preWorkoutMeal: null }
                        : {}),
                    })
                  }
                />
              </div>
            </m.div>
          ) : null}
        </AnimatePresence>
      </Section>
    </div>
  );
}

function TrainingPicker({
  title,
  hint,
  image,
  meals,
  value,
  disabled,
  noneLabel,
  onChange,
}: {
  title: string;
  hint: string;
  image: string | undefined;
  meals: readonly Meal[];
  value: Meal | null;
  disabled: Meal | null;
  noneLabel: string;
  onChange: (meal: Meal | null) => void;
}) {
  const tm = useTranslations("meals");
  const id = useId();
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <Illustration src={image} size={36} />
        <div>
          <p id={id} className="font-semibold">
            {title}
          </p>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
      <div role="radiogroup" aria-labelledby={id} className="mt-3 flex flex-wrap gap-2">
        {[null, ...sortMeals(meals)].map((meal) => {
          const on = value === meal;
          const blocked = meal !== null && meal === disabled;
          return (
            <button
              key={meal ?? "none"}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={blocked}
              onClick={() => onChange(meal)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors duration-150 disabled:opacity-40",
                on
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-bg hover:border-primary/60",
              )}
            >
              {meal ? tm(meal) : noneLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
