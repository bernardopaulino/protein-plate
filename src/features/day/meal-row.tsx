"use client";

import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ProgressRing } from "@/components/protein/progress-ring";
import { ProteinNumber } from "@/components/protein/protein-number";
import type { Meal } from "@/domain/meals";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { MealBadge } from "./meal-badge";

/**
 * One line of the agenda: the meal's ring (its protein against its own target, in its slice
 * color), the name, the foods in one line and the numbers. Opening it shows the meal in the panel
 * (desktop) or in a bottom sheet.
 */
export function MealRow({
  meal,
  title,
  summary,
  badge,
  total,
  target,
  color,
  kcalLabel,
  selected,
  expanded,
  controls,
  onOpen,
}: {
  meal: Meal;
  title: string;
  /** The meal's foods, or "Ainda nada aqui." */
  summary: string;
  badge?: string;
  total: number;
  target: number;
  color: string;
  kcalLabel?: string;
  /** Shown in the desktop panel. */
  selected: boolean;
  expanded: boolean;
  controls?: string;
  onOpen: () => void;
}) {
  const t = useTranslations("today");
  const lang = HTML_LANG[useLocale()];
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-expanded={expanded}
      aria-controls={controls}
      data-selected={selected}
      className="group flex min-h-17 w-full items-center gap-3 rounded-[1.25rem] px-2.5 py-2.5 text-left transition-colors duration-200 ease-out hover:bg-primary-soft/60 sm:min-h-19 sm:gap-3.5 sm:px-3 sm:py-3 xl:data-[selected=true]:bg-(--row-selected) xl:data-[selected=true]:shadow-[inset_0_0_0_1px_var(--row-selected-line)]"
    >
      <ProgressRing
        arcs={[{ key: meal, value: total, color }]}
        target={target}
        thickness={16}
        className="size-11"
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-display text-[1.0625rem] leading-tight font-bold tracking-[-0.02em] sm:text-lg">
              {title}
            </span>
            {badge ? <MealBadge label={badge} /> : null}
          </span>
          <span className="ml-auto flex items-baseline gap-1.5 whitespace-nowrap">
            <ProteinNumber value={total} size="md" />
            <span className="text-sm text-muted tabular">
              {t("ofTarget", { target: formatProtein(target, lang) })}
            </span>
          </span>
        </span>
        <span className="mt-0.5 flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-sm text-muted">{summary}</span>
          {kcalLabel ? (
            <span className="shrink-0 text-xs whitespace-nowrap text-muted tabular">
              {kcalLabel}
            </span>
          ) : null}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="-ml-1.5 size-5 shrink-0 text-muted transition-transform duration-200 ease-out group-hover:translate-x-0.5 max-[359px]:hidden xl:hidden"
      />
    </button>
  );
}
