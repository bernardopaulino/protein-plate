"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GoalProgress } from "@/components/protein/goal-progress";
import { MealGlyph, mealColor } from "@/components/wheel/sector-glyph";
import { CATALOG, FOOD_INDEX, foodName } from "@/content/catalog";
import { formatKcal, mealKcal, totalKcal } from "@/domain/calories";
import type { Allergen } from "@/domain/food";
import { mealTargets, sortMeals, type Meal } from "@/domain/meals";
import { formatProtein, mealProtein, totalProtein, type PlanItem } from "@/domain/protein";
import { allowedFoods, type Diet } from "@/domain/preferences";
import { closeTheGoal } from "@/domain/suggestions";
import { DayPlate } from "@/features/plate-3d/day-plate";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { clearLegacyStorage } from "@/lib/legacy-storage";
import { AddFoodDrawer } from "./add-food-drawer";
import { CloseGoalPanel } from "./close-goal-panel";
import { DayHeader } from "./day-header";
import { DayMeal } from "./day-meal";
import { ResetActions } from "./reset-actions";
import { useDay, type DayProfile } from "./use-day";
import { useShowKcal } from "./use-show-kcal";

export interface DayPreferences {
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
}

/**
 * "Hoje" (secção 10, ecrã 3): o dia da pessoa, carregado da conta. As mudanças aparecem logo e
 * gravam-se a seguir; só aparecem alimentos que a pessoa pode comer.
 */
export function DayView({
  day,
  preferences,
  mealRecipes = {},
  showKcal = false,
}: {
  day: { profile: DayProfile; items: PlanItem[]; revision: number };
  preferences: DayPreferences;
  /** Ver as calorias (preferência da conta; só informação) */
  showKcal?: boolean;
  /** A receita usada em cada refeição ("Pôr no meu dia" na página da receita). */
  mealRecipes?: Partial<Record<Meal, { id: string; title: string }>>;
}) {
  const t = useTranslations("today");
  const tm = useTranslations("meals");
  const tCommon = useTranslations("common");
  const locale = useLocale() as Locale;
  const lang = HTML_LANG[locale];
  const [drawerMeal, setDrawerMeal] = useState<Meal | null>(null);
  const [kcalOn, setKcalOn] = useShowKcal(showKcal);
  const kcalText = (kcal: number) => tCommon("kcal", { kcal: formatKcal(kcal, lang) });

  const personal = useMemo(
    () => ({
      foods: allowedFoods(CATALOG, preferences),
      preferred: new Set(preferences.likedFoods),
    }),
    [preferences],
  );
  const { profile } = day;
  const {
    items: allItems,
    isExample,
    status,
    add,
    setCount,
    remove,
    otherOptions,
    retry,
  } = useDay({ initialItems: day.items, initialRevision: day.revision, profile, personal });

  // Versões antigas guardavam uma cópia do dia (com o peso) no browser: deixa de ser precisa
  useEffect(() => clearLegacyStorage(), []);

  const target = profile.dailyTargetG;
  const allowedIds = new Set(personal.foods.map((f) => f.id));
  const items = allItems.filter((i) => allowedIds.has(i.foodId));
  const meals = sortMeals(profile.meals);
  const post = profile.postWorkoutMeal;
  const pre = profile.preWorkoutMeal;
  const targets = mealTargets(target, meals, post);
  const total = totalProtein(items, FOOD_INDEX);
  // O prato 3D recalcula a disposição só quando o dia muda (não a cada render)
  const plateItems = useMemo(
    () => allItems.filter((i) => personal.foods.some((f) => f.id === i.foodId)),
    [allItems, personal.foods],
  );
  const plateMeals = useMemo(() => sortMeals(profile.meals), [profile.meals]);
  const plateFoodName = useCallback(
    (id: string) => {
      const food = FOOD_INDEX.get(id);
      return food ? foodName(food, locale) : id;
    },
    [locale],
  );
  const close = closeTheGoal({
    target,
    items,
    meals,
    postWorkoutMeal: post,
    foods: personal.foods,
    foodIndex: FOOD_INDEX,
  });

  return (
    <div className="flex flex-col gap-4 pb-8">
      <DayHeader
        status={status}
        onRetry={retry}
        kcalOn={kcalOn}
        onKcalChange={(next) => void setKcalOn(next)}
      />

      {/*
        Telemóvel: uma coluna (progresso fixo em cima, refeições, fechar a meta). Desktop: as
        refeições à esquerda (duas colunas em ecrãs largos) e o progresso com "Para fechar a meta"
        numa coluna fixa à direita. No telemóvel a coluna lateral é display: contents e a ordem vem
        do order-*.
      */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="contents lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-4">
          <GoalProgress
            total={total}
            target={target}
            kcal={kcalOn ? totalKcal(items, FOOD_INDEX) : undefined}
            segments={meals.map((meal) => ({
              key: meal,
              value: mealProtein(items, meal, FOOD_INDEX),
              color: mealColor(meal),
            }))}
            sticky
            className="order-1 lg:static"
          />
          <DayPlate
            placement="sidebar"
            items={plateItems}
            meals={plateMeals}
            total={total}
            target={target}
            foodName={plateFoodName}
            className="order-1 hidden lg:flex"
          />
          <DayPlate
            placement="collapsible"
            items={plateItems}
            meals={plateMeals}
            total={total}
            target={target}
            foodName={plateFoodName}
            className="order-1 lg:hidden"
          />
          <CloseGoalPanel close={close} add={add} />
          <ResetActions isExample={isExample} otherOptions={otherOptions} />
        </div>
        <div className="order-2 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-start-1 lg:row-start-1 xl:grid-cols-[repeat(2,minmax(0,1fr))] xl:items-start">
          {meals.map((meal) => {
            const mealItems = items.filter((i) => i.meal === meal);
            return (
              <DayMeal
                key={meal}
                meal={meal}
                items={mealItems}
                title={tm(meal)}
                glyph={<MealGlyph meals={meals} meal={meal} className="size-8" />}
                badge={
                  meal === post ? tm("postWorkout") : meal === pre ? tm("preWorkout") : undefined
                }
                total={mealProtein(items, meal, FOOD_INDEX)}
                targetLabel={t("mealTarget", {
                  grams: formatProtein(targets.get(meal) ?? 0, lang),
                })}
                kcalLabel={
                  kcalOn && mealItems.length > 0
                    ? kcalText(mealKcal(items, meal, FOOD_INDEX))
                    : undefined
                }
                kcalText={kcalOn ? kcalText : undefined}
                recipe={mealRecipes[meal]}
                onAddFood={() => setDrawerMeal(meal)}
                setCount={setCount}
                remove={remove}
              />
            );
          })}
        </div>
      </div>

      <AddFoodDrawer
        meal={drawerMeal}
        open={drawerMeal !== null}
        onOpenChange={(open) => !open && setDrawerMeal(null)}
        onAdd={(foodId, portionId) => {
          if (drawerMeal) add({ meal: drawerMeal, foodId, portionId, count: 1 });
        }}
        foods={personal.foods}
        preferred={personal.preferred}
      />
    </div>
  );
}
