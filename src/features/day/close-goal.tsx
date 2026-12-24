"use client";

import { useLocale, useTranslations } from "next-intl";
import { SuggestionChip } from "@/components/protein/chips";
import { FOOD_INDEX, foodName } from "@/content/catalog";
import { findPortion } from "@/domain/food";
import type { NewItem } from "@/domain/plan";
import { formatPortions } from "@/domain/protein";
import type { Suggestion } from "@/domain/suggestions";
import { HTML_LANG } from "@/i18n/routing";

/** Two are enough to choose from without turning into a list to read. */
const SHOWN = 2;

/** "Para fechar a meta": foods that join the day with one tap. Only while something is missing. */
export function CloseGoal({
  suggestions,
  add,
}: {
  suggestions: readonly Suggestion[];
  add: (item: NewItem) => void;
}) {
  const t = useTranslations("today");
  const tm = useTranslations("meals");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  if (suggestions.length === 0) return null;
  return (
    <section aria-labelledby="fechar-meta">
      <h2 id="fechar-meta" className="text-sm font-semibold text-muted">
        {t("closeTitle")}
      </h2>
      <ul className="divide-y divide-border border-b border-border">
        {suggestions.slice(0, SHOWN).map((s) => {
          const food = FOOD_INDEX.get(s.foodId);
          const portion = food && findPortion(food, s.portionId);
          // Suggestions come from the catalog, so both always exist
          if (!food || !portion) return null;
          return (
            <li key={s.foodId}>
              <SuggestionChip
                protein={s.protein}
                title={foodName(food, locale)}
                detail={`${formatPortions(s.count, portion.label[locale], lang)} · ${tm(s.meal)}`}
                actionLabel={t("suggestionAction")}
                onSelect={() =>
                  add({
                    meal: s.meal,
                    foodId: s.foodId,
                    portionId: s.portionId,
                    count: s.count,
                  })
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
