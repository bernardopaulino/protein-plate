"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { formatKcal } from "@/domain/calories";
import { formatProtein, missingGrams, roundForDisplay } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { ProteinNumber } from "./protein-number";

/** Each meal's protein, in day order: one stretch of the bar. */
export interface DaySegment {
  key: string;
  value: number;
}

/**
 * The day in one number: the protein so far on the brand's dark green, what is missing in words
 * (never red, in an aria-live region) and a bar with one stretch per meal. `children` go at the
 * top (the screen's title and its options).
 */
export function DayTotal({
  total,
  target,
  segments,
  kcal,
  className,
  children,
}: {
  total: number;
  target: number;
  segments: readonly DaySegment[];
  /** Calories of the day's foods (only with "Calorias" on; information, never a goal). */
  kcal?: number;
  className?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("today");
  const lang = HTML_LANG[useLocale()];
  const missing = Math.max(0, target - total);
  const ofTarget = t("ofTarget", { target: formatProtein(target, lang) });
  // Past the target the stretches shrink to fit the bar
  const full = Math.max(total, target, 1);

  return (
    <section
      aria-label={t("progressLabel")}
      className={cn("flex flex-col bg-hero text-on-hero", className)}
    >
      {children}
      <p className="flex flex-wrap items-baseline gap-x-3">
        <ProteinNumber
          value={total}
          className="text-[5.5rem] leading-none font-semibold tracking-[-0.05em]"
          unitClassName="ml-1.5 text-[0.36em] tracking-normal text-hero-muted"
        />
        <span className="text-lg text-hero-muted tabular">{ofTarget}</span>
      </p>
      <div
        role="progressbar"
        aria-label={t("progressLabel")}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(Math.min(total, target))}
        aria-valuetext={`${formatProtein(total, lang)} g ${ofTarget}`}
        className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-hero-track"
      >
        {segments.map(({ key, value }) => (
          <span
            key={key}
            className="bg-accent transition-[width] duration-250 ease-out"
            style={{ width: `${(value / full) * 100}%` }}
          />
        ))}
      </div>
      <p aria-live="polite" aria-atomic="true" className="mt-3 text-lg font-semibold">
        {roundForDisplay(missing) === 0
          ? t("reached")
          : t("missing", { grams: missingGrams(missing) })}
      </p>
      {kcal !== undefined ? (
        <p className="text-sm text-hero-muted tabular">
          {t("kcalDay", { kcal: formatKcal(kcal, lang) })}
        </p>
      ) : null}
    </section>
  );
}
