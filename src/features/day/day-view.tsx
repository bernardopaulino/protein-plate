"use client";

import { Shuffle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ScreenHero } from "@/components/layout/screen-hero";
import { DayTotal } from "@/components/protein/day-total";
import { Button } from "@/components/ui/button";
import { CATALOG, FOOD_INDEX, foodNameById } from "@/content/catalog";
import { formatKcal, mealKcal, totalKcal } from "@/domain/calories";
import type { Allergen } from "@/domain/food";
import { mealTargets, sortMeals, type Meal } from "@/domain/meals";
import { allowedFoods, type Diet } from "@/domain/preferences";
import {
  mealProtein,
  missingGrams,
  roundForDisplay,
  totalProtein,
  type PlanItem,
} from "@/domain/protein";
import { closeTheGoal } from "@/domain/suggestions";
import { HTML_LANG } from "@/i18n/routing";
import { clearLegacyStorage } from "@/lib/legacy-storage";
import { AddFoodDrawer } from "./add-food-drawer";
import { CloseGoal } from "./close-goal";
import { DayLog, useLocalToday, type DayLogs } from "./day-log";
import { DayOptions } from "./day-options";
import { MealSection } from "./meal-section";
import { SaveStatus } from "./save-status";
import { useDay, type DayProfile } from "./use-day";
import { useShowKcal } from "./use-show-kcal";

export interface DayPreferences {
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
}

/**
 * "Hoje": one number (the day's protein), the meals, which open in place, and what closes the goal
 * while something is missing. Everything else is behind the options button. Changes show at once
 * and are saved right after; only foods the person can eat appear.
 */
export function DayView({
  day,
  preferences,
  mealRecipes = {},
  showKcal = false,
  dayLogs = {},
  notice,
}: {
  day: { profile: DayProfile; items: PlanItem[]; revision: number };
  preferences: DayPreferences;
  /** Show calories (account preference; informational only) */
  showKcal?: boolean;
  /** The recipe used in each meal ("Pôr no meu dia" on the recipe page). */
  mealRecipes?: Partial<Record<Meal, { id: string; title: string }>>;
  /** "Comi isto hoje": the marked dates around this week. */
  dayLogs?: DayLogs;
  /** Shown below the day's number (the demo account's banner). */
  notice?: ReactNode;
}) {
  const t = useTranslations("today");
  const tm = useTranslations("meals");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  // Each meal opens and closes on its own: closing one never moves the one just tapped
  const [openMeals, setOpenMeals] = useState<ReadonlySet<Meal>>(new Set());
  // The meal stays set after closing: the drawer keeps its content while it slides away
  const [drawerMeal, setDrawerMeal] = useState<Meal | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [kcalOn, setKcalOn] = useShowKcal(showKcal);
  const today = useLocalToday();
  const [logs, setLogs] = useState(dayLogs);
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
    currentRevision,
  } = useDay({ initialItems: day.items, initialRevision: day.revision, profile, personal });

  // Older versions kept a copy of the day (with the weight) in the browser: no longer needed
  useEffect(() => clearLegacyStorage(), []);

  const target = profile.dailyTargetG;
  const allowedIds = new Set(personal.foods.map((f) => f.id));
  const items = allItems.filter((i) => allowedIds.has(i.foodId));
  const meals = sortMeals(profile.meals);
  const targets = mealTargets(target, meals, profile.postWorkoutMeal);
  const total = totalProtein(items, FOOD_INDEX);
  const reaches = (grams: number) => roundForDisplay(Math.max(0, target - grams)) === 0;
  const reached = reaches(total);
  const todayLog = today ? logs[today] : undefined;
  const close = closeTheGoal({
    target,
    items,
    meals,
    postWorkoutMeal: profile.postWorkoutMeal,
    foods: personal.foods,
    foodIndex: FOOD_INDEX,
  });

  const toggle = (meal: Meal) =>
    setOpenMeals((prev) => {
      const next = new Set(prev);
      if (!next.delete(meal)) next.add(meal);
      return next;
    });

  const mealSection = (meal: Meal) => {
    const mealItems = items.filter((i) => i.meal === meal);
    const protein = mealProtein(items, meal, FOOD_INDEX);
    const missing = Math.max(0, (targets.get(meal) ?? 0) - protein);
    // A meal made from a recipe reads best by the recipe; otherwise, by its foods
    const recipe = mealItems.length > 0 ? mealRecipes[meal] : undefined;
    const summary = recipe
      ? t("fromRecipe", { title: recipe.title })
      : mealItems.map((i) => foodNameById(i.foodId, locale)).join(", ");
    return (
      <MealSection
        key={meal}
        meal={meal}
        title={tm(meal)}
        summary={summary || t("mealEmpty")}
        badge={
          meal === profile.postWorkoutMeal
            ? tm("postWorkout")
            : meal === profile.preWorkoutMeal
              ? tm("preWorkout")
              : undefined
        }
        total={protein}
        // Once the day gets there, how it is split no longer matters
        missing={!reached && roundForDisplay(missing) > 0 ? missingGrams(missing) : undefined}
        items={mealItems}
        kcalLabel={
          kcalOn && mealItems.length > 0 ? kcalText(mealKcal(items, meal, FOOD_INDEX)) : undefined
        }
        kcalText={kcalOn ? kcalText : undefined}
        recipe={recipe}
        open={openMeals.has(meal)}
        onToggle={() => toggle(meal)}
        onAddFood={() => {
          setDrawerMeal(meal);
          setDrawerOpen(true);
        }}
        setCount={setCount}
        remove={remove}
      />
    );
  };

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-6 pb-24 md:pb-12 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start xl:gap-x-20">
      <div className="flex min-w-0 flex-col gap-6">
        <ScreenHero>
          <div className="mb-5 flex items-center justify-between">
            <h1 className="text-lg font-semibold">{t("title")}</h1>
            <DayOptions
              isExample={isExample}
              otherOptions={otherOptions}
              kcalOn={kcalOn}
              onKcalChange={(next) => void setKcalOn(next)}
            />
          </div>
          <DayTotal
            total={total}
            target={target}
            segments={meals.map((m) => ({ key: m, value: mealProtein(items, m, FOOD_INDEX) }))}
            eaten={todayLog !== undefined && reaches(todayLog.proteinG)}
            kcal={kcalOn ? totalKcal(items, FOOD_INDEX) : undefined}
          />
        </ScreenHero>
        <SaveStatus status={status} onRetry={retry} />
        {notice}
      </div>

      <div className="min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1">
        <ul aria-label={t("mealsLabel")} className="-mt-2 divide-y divide-border">
          {meals.map(mealSection)}
        </ul>
        {isExample ? (
          <Button variant="ghost" size="sm" onClick={otherOptions} className="mt-1 -ml-4">
            <Shuffle aria-hidden />
            {t("otherOptions")}
          </Button>
        ) : null}
      </div>

      {/* Below the meals on phones: appearing above them, it would push the stepper being tapped */}
      {reached ? null : <CloseGoal suggestions={close.suggestions} add={add} />}

      <DayLog
        today={today}
        logs={logs}
        setLogs={setLogs}
        canLog={status === "saved" && allItems.length > 0}
        total={total}
        currentRevision={currentRevision}
      />

      <AddFoodDrawer
        meal={drawerMeal}
        inMeal={new Set(items.filter((i) => i.meal === drawerMeal).map((i) => i.foodId))}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onAdd={(foodId, portionId) => {
          if (drawerMeal) add({ meal: drawerMeal, foodId, portionId, count: 1 });
        }}
        foods={personal.foods}
        preferred={personal.preferred}
      />
    </div>
  );
}
