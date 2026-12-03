"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DayRing } from "@/components/protein/day-ring";
import { ProgressRing } from "@/components/protein/progress-ring";
import { mealColor } from "@/components/wheel/sector-glyph";
import { CATALOG, FOOD_INDEX, foodNameById } from "@/content/catalog";
import { formatKcal, mealKcal, totalKcal } from "@/domain/calories";
import type { Allergen } from "@/domain/food";
import { mealTargets, sortMeals, type Meal } from "@/domain/meals";
import { mealProtein, roundForDisplay, totalProtein, type PlanItem } from "@/domain/protein";
import { allowedFoods, type Diet } from "@/domain/preferences";
import { closeTheGoal } from "@/domain/suggestions";
import { DayPlate } from "@/features/plate-3d/day-plate";
import { HTML_LANG } from "@/i18n/routing";
import { clearLegacyStorage } from "@/lib/legacy-storage";
import { AddFoodDrawer } from "./add-food-drawer";
import { CloseGoalPanel } from "./close-goal-panel";
import { DayHeader } from "./day-header";
import { MealPanel } from "./meal-panel";
import { MealRow } from "./meal-row";
import { MealSheet } from "./meal-sheet";
import { ResetActions } from "./reset-actions";
import { useDay, type DayProfile } from "./use-day";
import { useMediaQuery } from "./use-media-query";
import { useShowKcal } from "./use-show-kcal";

export interface DayPreferences {
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
}

/** From xl the open meal sits in its own column; below, it opens in a bottom sheet. */
const WIDE = "(min-width: 80rem)";
const PANEL_ID = "refeicao";
const SHEET_ID = "folha-refeicao";

/**
 * "Hoje" as a work table: the agenda (one line per meal, with its ring), the open meal and the
 * day's ring with the 3D plate, side by side on desktop. On mobile, a sticky bar with the ring and
 * "Ver o prato", and the meal opens in a bottom sheet. Changes show at once and are saved right
 * after; only foods the person can eat appear.
 */
export function DayView({
  day,
  preferences,
  mealRecipes = {},
  showKcal = false,
}: {
  day: { profile: DayProfile; items: PlanItem[]; revision: number };
  preferences: DayPreferences;
  /** Show calories (account preference; informational only) */
  showKcal?: boolean;
  /** The recipe used in each meal ("Pôr no meu dia" on the recipe page). */
  mealRecipes?: Partial<Record<Meal, { id: string; title: string }>>;
}) {
  const t = useTranslations("today");
  const tm = useTranslations("meals");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const wide = useMediaQuery(WIDE);
  const [selected, setSelected] = useState<Meal | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [drawerMeal, setDrawerMeal] = useState<Meal | null>(null);
  // Adding a food from the sheet swaps the sheet for the food drawer; closing it brings it back
  const [backToSheet, setBackToSheet] = useState(false);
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

  // Older versions kept a copy of the day (with the weight) in the browser: no longer needed
  useEffect(() => clearLegacyStorage(), []);
  // Growing into the wide layout puts the open meal in its column: the sheet stays shut
  const sheetShown = sheetOpen && !wide;

  const target = profile.dailyTargetG;
  const allowedIds = new Set(personal.foods.map((f) => f.id));
  const items = allItems.filter((i) => allowedIds.has(i.foodId));
  const meals = sortMeals(profile.meals);
  const post = profile.postWorkoutMeal;
  const pre = profile.preWorkoutMeal;
  const targets = mealTargets(target, meals, post);
  const total = totalProtein(items, FOOD_INDEX);
  const meal = (m: Meal) => {
    const mealItems = items.filter((i) => i.meal === m);
    const protein = mealProtein(items, m, FOOD_INDEX);
    const mealTarget = targets.get(m) ?? 0;
    return {
      items: mealItems,
      protein,
      target: mealTarget,
      short: roundForDisplay(mealTarget - protein) > 0,
      title: tm(m),
      badge: m === post ? tm("postWorkout") : m === pre ? tm("preWorkout") : undefined,
      kcalLabel:
        kcalOn && mealItems.length > 0 ? kcalText(mealKcal(items, m, FOOD_INDEX)) : undefined,
    };
  };
  // The open meal: the chosen one or, on desktop, the first one still short of its target
  const open =
    selected && meals.includes(selected)
      ? selected
      : (meals.find((m) => meal(m).short) ?? meals[0]);
  const segments = meals.map((m) => ({ key: m, value: meal(m).protein, color: mealColor(m) }));
  const dayKcal = kcalOn ? totalKcal(items, FOOD_INDEX) : undefined;

  // The 3D plate recomputes the layout only when the day changes (not on every render)
  const plateItems = useMemo(
    () => allItems.filter((i) => personal.foods.some((f) => f.id === i.foodId)),
    [allItems, personal.foods],
  );
  const plateMeals = useMemo(() => sortMeals(profile.meals), [profile.meals]);
  const plateFoodName = useCallback((id: string) => foodNameById(id, locale), [locale]);
  const plate = {
    items: plateItems,
    meals: plateMeals,
    total,
    target,
    foodName: plateFoodName,
  };
  const close = closeTheGoal({
    target,
    items,
    meals,
    postWorkoutMeal: post,
    foods: personal.foods,
    foodIndex: FOOD_INDEX,
  });

  const openMeal = (m: Meal) => {
    setSelected(m);
    if (!window.matchMedia(WIDE).matches) setSheetOpen(true);
  };
  const addFood = (m: Meal) => {
    if (sheetShown) {
      setSheetOpen(false);
      setBackToSheet(true);
    }
    setDrawerMeal(m);
  };

  const panel = (id: string, className?: string) => {
    const m = open;
    if (!m) return null;
    const info = meal(m);
    return (
      <MealPanel
        id={`${id}-${m}`}
        meal={m}
        items={info.items}
        title={info.title}
        glyph={
          <ProgressRing
            arcs={[{ key: m, value: info.protein, color: mealColor(m) }]}
            target={info.target}
            thickness={16}
            className="size-10"
          />
        }
        badge={info.badge}
        total={info.protein}
        target={info.target}
        kcalLabel={info.kcalLabel}
        kcalText={kcalOn ? kcalText : undefined}
        recipe={mealRecipes[m]}
        onAddFood={() => addFood(m)}
        setCount={setCount}
        remove={remove}
        className={className}
      />
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      <DayHeader
        status={status}
        onRetry={retry}
        kcalOn={kcalOn}
        onKcalChange={(next) => void setKcalOn(next)}
      />

      {/* Mobile and tablet: the day's ring in a sticky bar, with the plate behind "Ver o prato" */}
      <div className="sticky top-16 z-30 -mx-4 flex items-center gap-3 border-b border-border bg-bg px-4 py-2 sm:-mx-6 sm:px-6 lg:hidden">
        <DayRing
          layout="compact"
          total={total}
          target={target}
          segments={segments}
          kcal={dayKcal}
          className="min-w-0 flex-1"
        />
        <DayPlate placement="collapsible" {...plate} className="shrink-0" />
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)_18rem] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <ul
            aria-label={t("mealsLabel")}
            className="flex flex-col gap-1 lg:border-t-2 lg:border-text lg:pt-2"
          >
            {meals.map((m) => {
              const info = meal(m);
              // A meal made from a recipe reads best by the recipe; otherwise, by its foods
              const recipe = info.items.length > 0 ? mealRecipes[m] : undefined;
              const summary = recipe
                ? t("fromRecipe", { title: recipe.title })
                : info.items.map((i) => foodNameById(i.foodId, locale)).join(" · ");
              const isOpen = m === open;
              // Only the open meal has a panel (beside the agenda, or in the sheet once shown)
              const shown = isOpen && (wide || sheetShown);
              return (
                <li key={m}>
                  <MealRow
                    meal={m}
                    title={info.title}
                    summary={summary || t("mealEmpty")}
                    badge={info.badge}
                    total={info.protein}
                    target={info.target}
                    color={mealColor(m)}
                    kcalLabel={info.kcalLabel}
                    selected={isOpen}
                    expanded={shown}
                    controls={shown ? `${wide ? PANEL_ID : SHEET_ID}-${m}` : undefined}
                    onOpen={() => openMeal(m)}
                  />
                </li>
              );
            })}
          </ul>
          <CloseGoalPanel close={close} add={add} />
          <ResetActions isExample={isExample} otherOptions={otherOptions} />
        </div>

        {/* xl: the open meal, the only white panel on the table */}
        <div className="hidden rounded-[1.75rem] border border-border bg-surface p-5 xl:sticky xl:top-24 xl:block xl:max-h-[calc(100dvh-7rem)] xl:overflow-y-auto">
          {panel(PANEL_ID)}
        </div>

        <aside className="hidden flex-col items-center gap-4 lg:sticky lg:top-24 lg:flex">
          <DayRing
            layout="large"
            total={total}
            target={target}
            segments={segments}
            kcal={dayKcal}
          />
          <DayPlate placement="sidebar" {...plate} className="w-full" />
        </aside>
      </div>

      <MealSheet open={sheetShown} onOpenChange={setSheetOpen} title={open ? meal(open).title : ""}>
        {sheetShown ? panel(SHEET_ID, "[&>header]:pr-12") : null}
      </MealSheet>

      <AddFoodDrawer
        meal={drawerMeal}
        open={drawerMeal !== null}
        onOpenChange={(next) => {
          if (next) return;
          setDrawerMeal(null);
          if (backToSheet && !window.matchMedia(WIDE).matches) setSheetOpen(true);
          setBackToSheet(false);
        }}
        onAdd={(foodId, portionId) => {
          if (drawerMeal) add({ meal: drawerMeal, foodId, portionId, count: 1 });
        }}
        foods={personal.foods}
        preferred={personal.preferred}
      />
    </div>
  );
}
