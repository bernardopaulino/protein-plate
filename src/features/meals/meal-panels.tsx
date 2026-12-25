"use client";

import { Loader2, Plus, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { PortionStepper } from "@/components/protein/portion-stepper";
import { ProteinNumber } from "@/components/protein/protein-number";
import { Button, buttonVariants } from "@/components/ui/button";
import { FOOD_INDEX, foodName } from "@/content/catalog";
import { itemKcal } from "@/domain/calories";
import type { MealRecipe } from "@/domain/contracts/recipe";
import { findPortion } from "@/domain/food";
import { formatPortions, itemProtein, type PlanItem } from "@/domain/protein";
import { Link } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import type { RecipeOptions } from "./recipe-request";
import type { MealProblem } from "./use-meal-recipes";

const TEXT_BUTTON =
  "inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0";

/** Why there is no recipe, in its own live region (it is there before the message comes). */
function Problem({ problem }: { problem: MealProblem | undefined }) {
  const t = useTranslations("mealsScreen");
  const te = useTranslations("recipes.errors");
  return (
    <p aria-live="polite" className="mt-3 empty:hidden">
      {problem ? (problem === "not_changed" ? t("notChanged") : te(problem)) : null}
    </p>
  );
}

/** A food in the meal: name, portions, protein and the stepper to change the portions. */
function FoodRow({
  item,
  kcalText,
  setCount,
  remove,
}: {
  item: PlanItem;
  /** Only with "Calorias" on. */
  kcalText?: (kcal: number) => string;
  setCount: (id: string, count: number) => void;
  remove: (id: string) => void;
}) {
  const t = useTranslations("mealsScreen");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const food = FOOD_INDEX.get(item.foodId);
  const portion = food ? findPortion(food, item.portionId) : undefined;
  const name = food ? foodName(food, locale) : t("item.unknown");
  return (
    <li className="flex min-h-15 items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 leading-snug font-semibold">
          {food ? (
            <Link href={`/alimentos/${food.id}`} className="hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
        </p>
        <p className="line-clamp-2 text-sm leading-snug text-muted">
          {portion ? formatPortions(item.count, portion.label[locale], lang) : null}
        </p>
        {portion && kcalText ? (
          <p className="text-sm leading-snug whitespace-nowrap text-muted tabular">
            {kcalText(itemKcal(item, FOOD_INDEX))}
          </p>
        ) : null}
      </div>
      <ProteinNumber
        value={itemProtein(item, FOOD_INDEX)}
        size="sm"
        className="font-semibold text-muted"
      />
      <PortionStepper
        count={item.count}
        onChange={(count) => setCount(item.id, count)}
        onRemove={() => remove(item.id)}
        decreaseLabel={t("item.decrease", { food: name })}
        increaseLabel={t("item.increase", { food: name })}
        removeLabel={t("item.remove", { food: name })}
      />
    </li>
  );
}

/** An open meal with its foods: the portions, another food, and a recipe made with them. */
export function FoodsPanel({
  items,
  kcalText,
  setCount,
  remove,
  onAddFood,
  options,
  onAdjust,
  onGenerate,
  busy,
  problem,
}: {
  /** Only this meal's items. */
  items: readonly PlanItem[];
  kcalText?: (kcal: number) => string;
  setCount: (id: string, count: number) => void;
  remove: (id: string) => void;
  onAddFood: () => void;
  /** How the recipe will be ("Ajustar" changes it). */
  options: RecipeOptions;
  onAdjust: () => void;
  onGenerate: () => void;
  busy: boolean;
  problem: MealProblem | undefined;
}) {
  const t = useTranslations("mealsScreen");
  return (
    <>
      {/* The recipe is made with the foods as they are now: they wait for it */}
      <fieldset disabled={busy} className="min-w-0">
        {items.length > 0 ? (
          <ul className="flex flex-col">
            {items.map((item) => (
              <FoodRow
                key={item.id}
                item={item}
                kcalText={kcalText}
                setCount={setCount}
                remove={remove}
              />
            ))}
          </ul>
        ) : (
          <p className="max-w-prose pb-2 text-muted">{t("emptyHint")}</p>
        )}
        <button type="button" onClick={onAddFood} className={cn(TEXT_BUTTON, "text-primary")}>
          <Plus aria-hidden />
          {t("addFood")}
        </button>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="min-w-0 text-muted tabular">
            {t("recipeOptions", { minutes: options.minutes, servings: options.servings })}
            {options.targetG === null ? null : ` · ${options.targetG} g`}
          </p>
          <button
            type="button"
            onClick={onAdjust}
            aria-haspopup="dialog"
            className={cn(TEXT_BUTTON, "shrink-0")}
          >
            <SlidersHorizontal aria-hidden />
            {t("adjust")}
          </button>
        </div>
      </fieldset>
      {/* aria-disabled, not disabled: it keeps the focus while the recipe is made */}
      <Button
        size="lg"
        onClick={onGenerate}
        aria-disabled={busy}
        className="mt-2 w-full aria-disabled:opacity-75"
      >
        {busy ? <Loader2 aria-hidden className="animate-spin" /> : null}
        {busy ? t("generating") : t("generate")}
      </Button>
      <Problem problem={problem} />
    </>
  );
}

/** An open meal with a recipe: seeing it, another one, or the foods again. */
export function RecipePanel({
  recipe,
  onAnother,
  onBackToFoods,
  busy,
  problem,
  justMade,
}: {
  recipe: MealRecipe;
  onAnother: () => void;
  onBackToFoods: () => void;
  busy: boolean;
  problem: MealProblem | undefined;
  /** It has just taken the place of "Gerar receita". */
  justMade: boolean;
}) {
  const t = useTranslations("mealsScreen");
  const see = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // The button that had the focus is gone; if the focus is elsewhere by now, it stays there
    if (justMade && document.activeElement === document.body) {
      see.current?.focus({ preventScroll: true });
    }
  }, [justMade]);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Link
          ref={see}
          href={`/receitas/${recipe.id}`}
          className={buttonVariants({ size: "lg", className: "px-3 text-base" })}
        >
          {t("seeRecipe")}
        </Link>
        <Button
          size="lg"
          variant="secondary"
          onClick={onAnother}
          aria-disabled={busy}
          className="px-3 text-base aria-disabled:opacity-75"
        >
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {busy ? t("generatingAnother") : t("another")}
        </Button>
      </div>
      <button
        type="button"
        onClick={onBackToFoods}
        disabled={busy}
        className={cn(TEXT_BUTTON, "mt-2 text-primary")}
      >
        {t("backToFoods")}
      </button>
      <Problem problem={problem} />
    </>
  );
}
