"use client";

import { ChefHat, ChevronDown, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { PortionStepper } from "@/components/protein/portion-stepper";
import { ProteinNumber } from "@/components/protein/protein-number";
import { Button, buttonVariants } from "@/components/ui/button";
import { FOOD_INDEX, foodName } from "@/content/catalog";
import { itemKcal } from "@/domain/calories";
import { findPortion } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { formatPortions, itemProtein, type PlanItem } from "@/domain/protein";
import { Link } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { MealBadge } from "./meal-badge";

/** A food in the meal: name, portions, protein and the stepper to change the portions. */
function DayItemRow({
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
  const t = useTranslations("today");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const food = FOOD_INDEX.get(item.foodId);
  const portion = food ? findPortion(food, item.portionId) : undefined;
  const name = food ? foodName(food, locale) : t("item.unknown");
  return (
    <li className="flex items-center gap-3 py-2">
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

/**
 * A meal of the day: its name, its foods and its protein in one line. A tap opens it in place, with
 * the portions to adjust, "Adicionar alimento" and, with two or more foods, "Cozinhar isto".
 */
export function MealSection({
  meal,
  title,
  summary,
  badge,
  total,
  missing,
  items,
  kcalLabel,
  kcalText,
  recipe,
  open,
  onToggle,
  onAddFood,
  setCount,
  remove,
}: {
  meal: Meal;
  title: string;
  /** The meal's foods, or "Ainda nada aqui." */
  summary: string;
  badge?: string;
  total: number;
  /** Whole grams still missing in this meal; undefined when there is nothing to say. */
  missing?: number;
  /** Only this meal's items. */
  items: readonly PlanItem[];
  kcalLabel?: string;
  kcalText?: (kcal: number) => string;
  /** The recipe used in this meal ("Pôr no meu dia" on the recipe page). */
  recipe?: { id: string; title: string };
  open: boolean;
  onToggle: () => void;
  onAddFood: () => void;
  setCount: (id: string, count: number) => void;
  remove: (id: string) => void;
}) {
  const t = useTranslations("today");
  const panelId = useId();
  const recipeFoods = [...new Set(items.map((i) => i.foodId))].filter((foodId) =>
    FOOD_INDEX.has(foodId),
  );
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="group flex min-h-20 w-full items-center gap-3 py-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-display text-lg leading-tight font-semibold tracking-[-0.02em]">
              {title}
            </span>
            {badge ? <MealBadge label={badge} /> : null}
          </span>
          <span className={cn("mt-1 block text-muted", open ? "sr-only" : "truncate")}>
            {summary}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <ProteinNumber value={total} className="text-[1.75rem] leading-none font-semibold" />
          {missing !== undefined ? (
            <span className="mt-1 text-sm text-muted tabular">
              {t("mealMissing", { grams: missing })}
            </span>
          ) : null}
          {kcalLabel ? (
            <span className="mt-1 text-xs whitespace-nowrap text-muted tabular">{kcalLabel}</span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-5 shrink-0 text-muted transition-transform duration-200 ease-out",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? (
        <section id={panelId} aria-label={title} className="flex flex-col gap-2 pb-5">
          {recipe && items.length > 0 ? (
            <Link
              href={`/receitas/${recipe.id}`}
              className="flex min-h-11 items-center gap-2 text-sm font-semibold hover:underline"
            >
              <ChefHat aria-hidden className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 truncate">{t("fromRecipe", { title: recipe.title })}</span>
            </Link>
          ) : null}
          {items.length > 0 ? (
            <ul className="flex flex-col">
              {items.map((item) => (
                <DayItemRow
                  key={item.id}
                  item={item}
                  kcalText={kcalText}
                  setCount={setCount}
                  remove={remove}
                />
              ))}
            </ul>
          ) : (
            <p className="text-muted">{summary}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="soft" size="sm" onClick={onAddFood}>
              <Plus aria-hidden />
              {t("addFood")}
            </Button>
            {recipeFoods.length >= 2 ? (
              <Link
                className={buttonVariants({ variant: "ghost", size: "sm" })}
                href={{
                  pathname: "/receitas/nova",
                  query: { refeicao: meal, alimentos: recipeFoods.slice(0, 6).join(",") },
                }}
              >
                <ChefHat aria-hidden />
                {t("recipe")}
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
    </li>
  );
}
