"use client";

import { Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { FilterChips } from "@/components/protein/chips";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Input } from "@/components/ui/input";
import { FoodCard } from "@/components/protein/food-card";
import { CATEGORIES, defaultPortion, type Category, type Food } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import {
  LISTED_FOODS,
  defaultPortionProtein,
  foodName,
  matchesSearch,
  portionLabel,
} from "@/content/catalog";

const VISIBLE = 30;

/**
 * "Adicionar a <refeição>" bottom sheet: search, filters, and the easiest foods for the meal first
 * (suited to that meal, no preparation, more protein).
 */
export function AddFoodDrawer({
  meal,
  open,
  onOpenChange,
  onAdd,
  foods = LISTED_FOODS,
  preferred,
}: {
  meal: Meal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (foodId: string, portionId: string) => void;
  /** Only the foods the person can eat (restrictions already applied). */
  foods?: readonly Food[];
  /** The ones they like come first. */
  preferred?: ReadonlySet<string>;
}) {
  const t = useTranslations("drawer");
  const tCommon = useTranslations("common");
  const tm = useTranslations("meals");
  const tc = useTranslations("categories");
  const te = useTranslations("ease");
  const tCatalog = useTranslations("catalog");
  const locale = useLocale();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category[]>([]);
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  const results = useMemo(() => {
    if (!meal) return [];
    return foods
      .filter(
        (f) =>
          f.role !== "pantry" &&
          matchesSearch(f, query) &&
          (category.length === 0 || category.includes(f.category)),
      )
      .sort((a, b) => {
        const fitA = a.moments.includes(meal) ? 0 : 1;
        const fitB = b.moments.includes(meal) ? 0 : 1;
        const mineA = preferred?.has(a.id) ? 0 : 1;
        const mineB = preferred?.has(b.id) ? 0 : 1;
        const proteinA = a.role === "protein" ? 0 : 1;
        const proteinB = b.role === "protein" ? 0 : 1;
        return (
          fitA - fitB ||
          mineA - mineB ||
          proteinA - proteinB ||
          a.ease - b.ease ||
          defaultPortionProtein(b) - defaultPortionProtein(a)
        );
      });
  }, [meal, query, category, foods, preferred]);

  const categories = CATEGORIES.filter((c) =>
    foods.some((f) => f.role !== "pantry" && f.category === c),
  );

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery("");
          setCategory([]);
          setLastAdded(null);
        }
      }}
      title={meal ? t("title", { meal: tm(meal) }) : ""}
      showTitle
      closeLabel={tCommon("close")}
      className="bg-bg"
    >
      <div className="flex flex-col gap-3 px-4">
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            {t("search")}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          />
          <Input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            className="pl-12"
          />
        </div>
        <FilterChips
          label={tCatalog("category")}
          options={categories.map((c) => ({ value: c, label: tc(c) }))}
          selected={category}
          onChange={setCategory}
        />
        <p aria-live="polite" className="text-sm text-muted">
          {lastAdded
            ? t("added", { food: lastAdded })
            : query || category.length
              ? t("results", { count: results.length })
              : t("easiest")}
        </p>
      </div>

      <ul className="mt-2 flex flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {results.slice(0, VISIBLE).map((food) => {
          const portion = defaultPortion(food);
          const name = foodName(food, locale);
          return (
            <li key={food.id}>
              <FoodCard
                name={name}
                portionLabel={portionLabel(portion, locale)}
                protein={defaultPortionProtein(food)}
                meta={`${tc(food.category)} · ${te(String(food.ease) as "1" | "2" | "3")}`}
                onAdd={() => {
                  onAdd(food.id, portion.id);
                  setLastAdded(name);
                }}
                addLabel={t("add", { food: name })}
              />
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
