"use client";

import { ArrowRight, CircleUserRound, CookingPot, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { CATALOG, FOOD_INDEX, foodNameById } from "@/content/catalog";
import { mealPlate } from "@/content/food-images";
import { formatKcal, mealKcal } from "@/domain/calories";
import type { RecipeCard } from "@/domain/contracts/recipe";
import type { Allergen } from "@/domain/food";
import { mealTargets, sortMeals, type Meal } from "@/domain/meals";
import { allowedFoods, type Diet } from "@/domain/preferences";
import {
  formatProtein,
  mealProtein,
  missingGrams,
  roundForDisplay,
  type PlanItem,
} from "@/domain/protein";
import { recipeFoodIds } from "@/domain/recipe-base";
import { recipeTarget } from "@/domain/recipe-options";
import { reachesTarget } from "@/domain/suggestions";
import { Link, useRouter } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { clearLegacyStorage } from "@/lib/legacy-storage";
import { AddFoodDrawer } from "./add-food-drawer";
import { FoodsPanel, RecipePanel } from "./meal-panels";
import { MealSection, mealRowId } from "./meal-section";
import { MealsOptions } from "./meals-options";
import { RecipeList } from "./recipe-list";
import { initialOptions, type CookingProfile, type RecipeOptions } from "./recipe-request";
import { SaveStatus } from "./save-status";
import { useDay, type DayProfile } from "./use-day";
import { useMealRecipes, type DayJob, type MealRecipes } from "./use-meal-recipes";
import { useShowKcal } from "./use-show-kcal";

/** Most recipes never need it: its code loads when asked for. */
const RecipeAdjust = dynamic(() => import("./recipe-adjust").then((m) => m.RecipeAdjust));

export interface FoodPreferences {
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
}

/**
 * "Refeições", the app's one screen: what to eat at each meal, as foods in real portions or as a
 * recipe made with them. One sentence says what they add up to; each meal opens in place, with its
 * portions and "Gerar receita". Changes show at once and are saved right after; only foods the
 * person can eat appear.
 */
export function MealsView({
  day,
  preferences,
  cooking,
  recipes: { meals: stored, recipes: recipeCards },
  job,
  showKcal,
  notice,
}: {
  day: { profile: DayProfile; items: PlanItem[]; revision: number };
  preferences: FoodPreferences;
  cooking: CookingProfile;
  /** The recipe of each meal that has one, and all of the person's. */
  recipes: { meals: MealRecipes; recipes: RecipeCard[] };
  /** A whole-day request still going. */
  job: DayJob | null;
  /** Show calories (account preference; informational only) */
  showKcal: boolean;
  /** Shown below the green block (the demo account's banner). */
  notice?: ReactNode;
}) {
  const t = useTranslations("mealsScreen");
  const te = useTranslations("recipes.errors");
  const tm = useTranslations("meals");
  const tn = useTranslations("nav");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const router = useRouter();
  // Each meal opens and closes on its own: closing one never moves the one just tapped
  const [openMeals, setOpenMeals] = useState<ReadonlySet<Meal>>(new Set());
  // The meal stays set after closing: a sheet keeps its content while it slides away
  const [drawerMeal, setDrawerMeal] = useState<Meal | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [adjustMeal, setAdjustMeal] = useState<Meal | null>(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjusted, setAdjusted] = useState<Partial<Record<Meal, RecipeOptions>>>({});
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
    flush,
  } = useDay({
    initialItems: day.items,
    initialRevision: day.revision,
    profile,
    personal,
    // "Back" shows a page as it was loaded: this clears it, so the meals come as they are now
    onOutdated: router.refresh,
  });
  const made = useMealRecipes({ stored, job, cooking, flush });
  const { recipes } = made;

  // Older versions kept a copy of the day (with the weight) in the browser: no longer needed
  useEffect(() => clearLegacyStorage(), []);
  // The meals changed elsewhere: their recipes may have changed too
  useEffect(() => {
    if (status === "conflict") router.refresh();
  }, [status, router]);

  const target = profile.dailyTargetG;
  const allowedIds = new Set(personal.foods.map((f) => f.id));
  const items = allItems.filter((i) => allowedIds.has(i.foodId));
  const meals = sortMeals(profile.meals);
  const targets = mealTargets(target, meals, profile.postWorkoutMeal);
  const proteinOf = (meal: Meal) =>
    recipes[meal]?.proteinPerServingG ?? mealProtein(items, meal, FOOD_INDEX);
  const kcalOf = (meal: Meal) => recipes[meal]?.kcal ?? mealKcal(items, meal, FOOD_INDEX);
  const total = meals.reduce((sum, meal) => sum + proteinOf(meal), 0);
  // By the numbers as they are shown: 159.6 g reads "160 g", so it has reached 160 g
  const reached = roundForDisplay(total) >= roundForDisplay(target);
  const withoutRecipe = meals.filter((meal) => !recipes[meal]);
  const optionsOf = (meal: Meal) => adjusted[meal] ?? initialOptions(cooking, recipes[meal]);

  const toggle = (meal: Meal) =>
    setOpenMeals((prev) => {
      const next = new Set(prev);
      if (!next.delete(meal)) next.add(meal);
      return next;
    });
  const generate = (meal: Meal) =>
    void made.generate(meal, optionsOf(meal), recipeFoodIds(items, meal));

  const mealSection = (meal: Meal) => {
    const mealItems = items.filter((i) => i.meal === meal);
    const recipe = recipes[meal];
    const protein = proteinOf(meal);
    const mealTarget = targets.get(meal) ?? 0;
    // A recipe gets about there, by the same rule its own page uses ("Chega à meta de…")
    const missing =
      recipe && reachesTarget(protein, mealTarget) ? 0 : Math.max(0, mealTarget - protein);
    const shared = { busy: made.busy.has(meal), problem: made.problems[meal] };
    return (
      <MealSection
        key={meal}
        meal={meal}
        title={tm(meal)}
        badge={
          meal === profile.postWorkoutMeal
            ? tm("postWorkout")
            : meal === profile.preWorkoutMeal
              ? tm("preWorkout")
              : undefined
        }
        image={recipe ? recipe.image : mealPlate(mealItems)}
        foods={mealItems.map((i) => foodNameById(i.foodId, locale)).join(", ") || t("mealEmpty")}
        recipeTitle={recipe?.title}
        busy={shared.busy}
        protein={protein}
        // Once the day gets there, how it is split no longer matters
        missing={!reached && roundForDisplay(missing) > 0 ? missingGrams(missing) : undefined}
        kcalLabel={kcalOn && (recipe || mealItems.length > 0) ? kcalText(kcalOf(meal)) : undefined}
        open={openMeals.has(meal)}
        onToggle={() => toggle(meal)}
      >
        {recipe ? (
          <RecipePanel
            {...shared}
            recipe={recipe}
            onAnother={() => generate(meal)}
            onBackToFoods={() => {
              void made.remove([meal]);
              document.getElementById(mealRowId(meal))?.focus({ preventScroll: true });
            }}
            justMade={made.arrived.includes(meal)}
          />
        ) : (
          <FoodsPanel
            {...shared}
            items={mealItems}
            kcalText={kcalOn ? kcalText : undefined}
            setCount={setCount}
            remove={remove}
            onAddFood={() => {
              setDrawerMeal(meal);
              setDrawerOpen(true);
            }}
            options={optionsOf(meal)}
            onAdjust={() => {
              setAdjustMeal(meal);
              setAdjustOpen(true);
            }}
            onGenerate={() => generate(meal)}
          />
        )}
      </MealSection>
    );
  };

  const { dayProblem } = made;
  const names = (list: readonly Meal[]) =>
    new Intl.ListFormat(lang).format(list.map((meal) => tm(meal).toLowerCase()));

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-6 pb-12 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:items-start xl:gap-x-20">
      <div className="flex min-w-0 flex-col gap-6">
        <ScreenHero>
          <HeroBar title={t("title")}>
            <MealsOptions
              isExample={isExample}
              otherOptions={() => {
                otherOptions();
                void made.remove(meals);
              }}
              kcalOn={kcalOn}
              onKcalChange={(next) => void setKcalOn(next)}
            />
            <Link
              href="/conta"
              prefetch={false}
              aria-label={tn("profile")}
              className="grid size-11 place-items-center rounded-full transition-colors duration-200 hover:bg-hero-track md:hidden"
            >
              <CircleUserRound aria-hidden className="size-6" />
            </Link>
          </HeroBar>
          <h2 className="text-[2rem] leading-[1.12] font-semibold tracking-[-0.03em]">
            {t("question")}
          </h2>
          {/* Two lines from the start: reaching the goal never moves the meals */}
          <p
            aria-live="polite"
            aria-atomic="true"
            className="mt-2 min-h-[2.9em] text-lg leading-[1.45] text-hero-muted tabular"
          >
            {t.rich(reached ? "reaches" : "short", {
              count: meals.length,
              total: formatProtein(total, lang),
              target: formatProtein(target, lang),
              b: (chunks) => <b className="font-semibold text-on-hero">{chunks}</b>,
            })}
          </p>
          {kcalOn ? (
            <p className="mt-1 text-hero-muted tabular">
              {t("kcalTotal", {
                kcal: formatKcal(
                  meals.reduce((sum, meal) => sum + kcalOf(meal), 0),
                  lang,
                ),
              })}
            </p>
          ) : null}
        </ScreenHero>
        <SaveStatus status={status} onRetry={() => void flush()} />
        {notice}
      </div>

      <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <ul aria-label={t("mealsLabel")} className="-mt-2 divide-y divide-border">
          {meals.map(mealSection)}
        </ul>
        {withoutRecipe.length > 0 ? (
          <button
            type="button"
            onClick={() => void made.generateDay(withoutRecipe)}
            aria-disabled={made.dayBusy}
            className="group flex min-h-15 w-full items-center gap-3 border-t border-border text-left font-semibold"
          >
            {made.dayBusy ? (
              <Loader2 aria-hidden className="size-5 shrink-0 animate-spin text-primary" />
            ) : (
              <CookingPot aria-hidden className="size-5 shrink-0 text-primary" />
            )}
            <span className="flex-1">{made.dayBusy ? t("generatingDay") : t("generateDay")}</span>
            {made.dayBusy ? null : (
              <ArrowRight
                aria-hidden
                className="size-5 shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              />
            )}
          </button>
        ) : null}
        <p aria-live="polite" className="mt-2 max-w-prose empty:hidden">
          {!dayProblem
            ? null
            : dayProblem.code === "quota_exceeded" && dayProblem.remaining !== undefined
              ? t("quotaShort", {
                  count: dayProblem.meals.length,
                  remaining: dayProblem.remaining,
                })
              : dayProblem.code === "generation_failed"
                ? t("dayFailed", { meals: names(dayProblem.meals) })
                : te(dayProblem.code)}
        </p>
        <p aria-live="polite" className="sr-only">
          {made.arrived.length > 0
            ? t("arrived", { count: made.arrived.length, meals: names(made.arrived) })
            : null}
        </p>
      </div>

      <RecipeList recipes={recipeCards} />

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
      {adjustMeal ? (
        <RecipeAdjust
          key={adjustMeal}
          open={adjustOpen}
          onOpenChange={setAdjustOpen}
          options={optionsOf(adjustMeal)}
          onChange={(options) => setAdjusted((all) => ({ ...all, [adjustMeal]: options }))}
          mealTarget={recipeTarget(targets.get(adjustMeal) ?? 0)}
          profileEquipment={cooking.equipment}
        />
      ) : null}
    </div>
  );
}
