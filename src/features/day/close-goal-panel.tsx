"use client";

import { Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { SuggestionChip } from "@/components/protein/chips";
import { FOOD_INDEX, foodName } from "@/content/catalog";
import { findPortion } from "@/domain/food";
import type { NewItem } from "@/domain/plan";
import { formatCount, formatProtein } from "@/domain/protein";
import type { closeTheGoal } from "@/domain/suggestions";
import { HTML_LANG } from "@/i18n/routing";

/** "Para fechar a meta": what's left and suggestions that join the day with one tap. */
export function CloseGoalPanel({
  close,
  add,
}: {
  close: ReturnType<typeof closeTheGoal>;
  add: (item: NewItem) => void;
}) {
  const t = useTranslations("today");
  const tm = useTranslations("meals");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  return (
    <section
      aria-labelledby="fechar-meta"
      className="rounded-card border border-primary/40 bg-primary-soft/50 p-4"
    >
      <h2 id="fechar-meta" className="flex items-center gap-2 text-lg font-bold">
        <Sparkles aria-hidden className="size-5 text-primary" />
        {t("closeTitle")}
      </h2>
      {close.reached ? (
        <p className="mt-2">{t("closeDone")}</p>
      ) : (
        <>
          <p className="mt-1 text-muted">
            {close.suggestions.some((s) => s.covers)
              ? t("closeLead", { grams: formatProtein(close.missing, lang) })
              : t("closePartial", { grams: formatProtein(close.missing, lang) })}
          </p>
          <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)] 2xl:grid-cols-2">
            {close.suggestions.map((s) => {
              const food = FOOD_INDEX.get(s.foodId);
              const portion = food && findPortion(food, s.portionId);
              // Suggestions come from the catalog, so both always exist
              if (!food || !portion) return null;
              const name = foodName(food, locale);
              const detail = `${formatCount(s.count, lang)} × ${portion.label[locale].toLowerCase()} · ${tm(s.meal)}`;
              return (
                <li key={s.foodId}>
                  <SuggestionChip
                    protein={s.protein}
                    title={name}
                    detail={detail}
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
        </>
      )}
    </section>
  );
}
