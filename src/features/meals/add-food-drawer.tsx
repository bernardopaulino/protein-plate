"use client";

import { Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { SuggestionChip } from "@/components/protein/chips";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Input } from "@/components/ui/input";
import { defaultPortionProtein, foodName, portionLabel } from "@/content/catalog";
import { defaultPortion, type Food } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { mealFoods } from "./meal-foods";

interface AddFoodProps {
  meal: Meal;
  /** What the meal already has. */
  inMeal: ReadonlySet<string>;
  onAdd: (foodId: string, portionId: string) => void;
  /** Only the foods the person can eat (restrictions already applied). */
  foods: readonly Food[];
  /** The ones they like come first. */
  preferred: ReadonlySet<string>;
}

/** The sheet's content: mounted each time it opens, so it always starts from the suggestions. */
function AddFood({ meal, inMeal, onAdd, foods, preferred }: AddFoodProps) {
  const t = useTranslations("drawer");
  const locale = useLocale();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  // As it was on opening: a food added now keeps its line, or the list would move under the finger
  const [had] = useState(inMeal);
  const results = useMemo(
    () => mealFoods({ foods, meal, query, preferred, inMeal: had }),
    [foods, meal, query, preferred, had],
  );
  const last = results.find((f) => f.id === added.at(-1));

  return (
    <>
      <div className="relative mx-4">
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
      <p aria-live="polite" className="mx-4 mt-4 text-sm font-semibold text-muted">
        {last
          ? t("added", { food: foodName(last, locale) })
          : query.trim()
            ? t("results", { count: results.length })
            : t("suggestions")}
      </p>
      <ul className="mt-1 divide-y divide-border overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {results.map((food) => {
          const portion = defaultPortion(food);
          return (
            <li key={food.id}>
              <SuggestionChip
                protein={defaultPortionProtein(food)}
                title={foodName(food, locale)}
                detail={portionLabel(portion, locale)}
                onSelect={() => {
                  onAdd(food.id, portion.id);
                  setAdded((ids) => [...ids, food.id]);
                }}
                actionLabel={t("add")}
                done={added.includes(food.id)}
              />
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * "Adicionar a <refeição>": a search and a few suggestions for the meal; one tap adds a portion.
 * The sheet stays open, to add more than one food.
 */
export function AddFoodDrawer({
  open,
  onOpenChange,
  meal,
  ...props
}: Omit<AddFoodProps, "meal"> & {
  meal: Meal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("drawer");
  const tc = useTranslations("common");
  const tm = useTranslations("meals");
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={meal ? t("title", { meal: tm(meal) }) : ""}
      showTitle
      closeLabel={tc("close")}
      className="bg-bg"
    >
      {meal ? <AddFood meal={meal} {...props} /> : null}
    </BottomSheet>
  );
}
