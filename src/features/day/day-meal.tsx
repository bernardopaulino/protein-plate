"use client";

import { ChefHat, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Illustration } from "@/components/illustration";
import { MealSection } from "@/components/protein/meal-section";
import { PortionStepper } from "@/components/protein/portion-stepper";
import { ProteinNumber } from "@/components/protein/protein-number";
import { Button } from "@/components/ui/button";
import { FOOD_INDEX, foodName } from "@/content/catalog";
import { foodImage } from "@/content/food-images.generated";
import { itemKcal } from "@/domain/calories";
import { findPortion } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { formatCount, itemProtein, type PlanItem } from "@/domain/protein";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";

/** Um alimento da refeição: nome, porções, proteína e o passo para mudar as porções. */
function DayItemRow({
  item,
  kcalText,
  setCount,
  remove,
}: {
  item: PlanItem;
  /** Só com "Calorias" ligado. */
  kcalText?: (kcal: number) => string;
  setCount: (id: string, count: number) => void;
  remove: (id: string) => void;
}) {
  const t = useTranslations("today");
  const locale = useLocale() as Locale;
  const lang = HTML_LANG[locale];
  const kcalOn = kcalText !== undefined;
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
        {/* Linha própria: no telemóvel a porção já ocupa as 2 linhas do clamp */}
        {portion && kcalOn ? (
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

/** Uma refeição do "Hoje": os alimentos, "Adicionar alimento" e, com dois ou mais, "Receita". */
export function DayMeal({
  meal,
  items,
  title,
  glyph,
  badge,
  total,
  targetLabel,
  kcalLabel,
  kcalText,
  recipe,
  onAddFood,
  setCount,
  remove,
}: {
  meal: Meal;
  /** Só os desta refeição. */
  items: PlanItem[];
  title: string;
  glyph: ReactNode;
  badge?: string;
  total: number;
  targetLabel: string;
  kcalLabel?: string;
  kcalText?: (kcal: number) => string;
  /** A receita usada nesta refeição ("Pôr no meu dia" na página da receita). */
  recipe?: { id: string; title: string };
  onAddFood: () => void;
  setCount: (id: string, count: number) => void;
  remove: (id: string) => void;
}) {
  const t = useTranslations("today");
  const mealItems = items;
  const recipeFoods = [...new Set(mealItems.map((i) => i.foodId))].filter((id) =>
    FOOD_INDEX.has(id),
  );
  return (
    <MealSection
      id={`refeicao-${meal}`}
      title={title}
      glyph={glyph}
      postWorkoutLabel={badge}
      total={total}
      targetLabel={targetLabel}
      kcalLabel={kcalLabel}
      footer={
        <>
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
        </>
      }
    >
      {recipe && mealItems.length > 0 ? (
        <Link
          href={`/receitas/${recipe.id}`}
          className="mb-2 flex items-center gap-2 rounded-2xl bg-primary-soft px-3 py-2 text-sm font-semibold hover:underline"
        >
          <ChefHat aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">{t("fromRecipe", { title: recipe.title })}</span>
        </Link>
      ) : null}
      {mealItems.length === 0 ? (
        <p className="text-sm text-muted">{t("mealEmpty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {mealItems.map((item) => (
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
    </MealSection>
  );
}
