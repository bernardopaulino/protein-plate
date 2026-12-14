"use client";

import { ChefHat, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Illustration } from "@/components/illustration";
import { PortionStepper } from "@/components/protein/portion-stepper";
import { ProteinNumber } from "@/components/protein/protein-number";
import { Button } from "@/components/ui/button";
import { FOOD_INDEX, foodName } from "@/content/catalog";
import { foodImage } from "@/content/food-images.generated";
import { itemKcal } from "@/domain/calories";
import { findPortion } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { formatCount, formatProtein, itemProtein, type PlanItem } from "@/domain/protein";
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
    <li className="flex items-center gap-3 py-2.5">
      {food ? <Illustration src={foodImage(food.id)} size={32} /> : null}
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
          {portion
            ? t("item.portions", {
                count: formatCount(item.count, lang),
                portion: portion.label[locale].toLowerCase(),
              })
            : null}
        </p>
        {/* Own line: on mobile the portion already fills the clamp's 2 lines */}
        {portion && kcalText ? (
          <p className="text-sm leading-snug whitespace-nowrap text-muted tabular">
            {kcalText(itemKcal(item, FOOD_INDEX))}
          </p>
        ) : null}
      </div>
      <ProteinNumber value={itemProtein(item, FOOD_INDEX)} size="md" />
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
 * The open meal: its protein against its target, its foods with the portion stepper, "Adicionar
 * alimento" and, with two or more foods, "Cozinhar isto". The same content goes in the desktop
 * panel and in the mobile sheet (`id` differs, so the page never has two equal ids).
 */
export function MealPanel({
  id,
  meal,
  items,
  title,
  glyph,
  badge,
  total,
  target,
  kcalLabel,
  kcalText,
  recipe,
  onAddFood,
  setCount,
  remove,
  className,
}: {
  id: string;
  meal: Meal;
  /** Only this meal's items. */
  items: PlanItem[];
  title: string;
  /** Beside the title: the meal's ring, which fills as the portions change. */
  glyph: ReactNode;
  badge?: string;
  total: number;
  target: number;
  kcalLabel?: string;
  kcalText?: (kcal: number) => string;
  /** The recipe used in this meal ("Pôr no meu dia" on the recipe page). */
  recipe?: { id: string; title: string };
  onAddFood: () => void;
  setCount: (id: string, count: number) => void;
  remove: (id: string) => void;
  className?: string;
}) {
  const t = useTranslations("today");
  const lang = HTML_LANG[useLocale()];
  const headingId = `${id}-titulo`;
  const recipeFoods = [...new Set(items.map((i) => i.foodId))].filter((foodId) =>
    FOOD_INDEX.has(foodId),
  );
  return (
    <section id={id} aria-labelledby={headingId} className={cn("flex flex-col", className)}>
      <header>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {glyph}
          <h2 id={headingId} className="text-2xl leading-tight font-bold">
            {title}
          </h2>
          {badge ? <MealBadge label={badge} /> : null}
        </div>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <ProteinNumber value={total} size="xl" />
          <span className="text-muted tabular">
            {t("mealOfTarget", { target: formatProtein(target, lang) })}
          </span>
        </p>
        {kcalLabel ? <p className="text-sm text-muted tabular">{kcalLabel}</p> : null}
      </header>

      {recipe && items.length > 0 ? (
        <Link
          href={`/receitas/${recipe.id}`}
          className="mt-3 flex items-center gap-2 rounded-2xl bg-primary-soft px-3 py-2 text-sm font-semibold hover:underline"
        >
          <ChefHat aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">{t("fromRecipe", { title: recipe.title })}</span>
        </Link>
      ) : null}

      <div className="mt-3 border-t border-border">
        {items.length === 0 ? (
          <p className="py-4 text-muted">{t("mealEmpty")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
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
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Button variant="soft" size="sm" onClick={onAddFood}>
          <Plus aria-hidden />
          {t("addFood")}
        </Button>
        {recipeFoods.length >= 2 ? (
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-auto min-h-11 max-w-full py-2 text-left whitespace-normal"
          >
            <Link
              href={{
                pathname: "/receitas/nova",
                query: { refeicao: meal, alimentos: recipeFoods.slice(0, 6).join(",") },
              }}
            >
              <ChefHat aria-hidden />
              {t("recipe")}
            </Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
