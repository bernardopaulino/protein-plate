"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatKcal } from "@/domain/calories";
import { formatProtein, roundForDisplay } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { ProteinNumber } from "./protein-number";

export interface ProgressSegment {
  key: string;
  value: number;
  /** The slice color (e.g. "var(--meal-almoco)"). */
  color: string;
}

/**
 * Thick progress bar up to the goal: the wheel unrolled, with one segment per meal in its slice
 * color (without segments, a single color). Below the goal it reads "Faltam X g" (never red); the
 * message sits in an aria-live region for screen readers. With `kcal`, a subtle line with the
 * calories of the day's foods (information only, never a goal).
 */
export function GoalProgress({
  total,
  target,
  kcal,
  segments,
  sticky = false,
  className,
}: {
  total: number;
  target: number;
  /** Calories of the day's foods (only with "Calorias" on) */
  kcal?: number;
  /** Each meal's protein, in day order. */
  segments?: readonly ProgressSegment[];
  sticky?: boolean;
  className?: string;
}) {
  const t = useTranslations("today");
  const locale = HTML_LANG[useLocale()];
  const ratio = target > 0 ? Math.min(1, total / target) : 0;
  const missing = Math.max(0, target - total);
  const reached = roundForDisplay(missing) === 0;
  const over = total - target;
  // Each meal takes its share of the current total (scaled to fit the bar once past the goal)
  const scale = target > 0 ? Math.min(1, total / target) / Math.max(total, 1e-9) : 0;
  const parts =
    segments && segments.length > 0
      ? segments
          .filter((s) => s.value > 0)
          .map((s) => ({ key: s.key, color: s.color, width: s.value * scale * 100 }))
      : [{ key: "total", color: "var(--primary)", width: ratio * 100 }];

  const message = !reached
    ? t("missing", { grams: formatProtein(missing, locale) })
    : roundForDisplay(over) >= 1
      ? t("over", { grams: formatProtein(over, locale) })
      : t("reached");

  return (
    <section
      aria-label={t("progressLabel")}
      className={cn(
        "rounded-[1.75rem] border border-border bg-surface p-4 sm:p-5",
        sticky && "sticky top-[4.5rem] z-30",
        className,
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <p className="flex shrink-0 items-baseline gap-2">
          <ProteinNumber value={total} size="xl" />
          <span className="whitespace-nowrap text-muted tabular">
            {t("ofTarget", { target: formatProtein(target, locale) })}
          </span>
        </p>
        <p
          aria-live="polite"
          aria-atomic="true"
          className={cn("ml-auto text-right font-semibold", reached && "text-primary")}
        >
          {message}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={t("progressLabel")}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(Math.min(total, target))}
        aria-valuetext={`${formatProtein(total, locale)} g ${t("ofTarget", { target: formatProtein(target, locale) })}`}
        className={cn(
          "mt-3 rounded-full p-[3px] transition-colors duration-300 ease-out",
          // On reaching the goal, --accent only as a background: a frame around the full bar
          reached ? "bg-accent" : "bg-track",
        )}
      >
        <div className="flex h-4 w-full overflow-hidden rounded-full">
          {parts.map((part) => (
            <span
              key={part.key}
              className="h-full shrink-0 border-r-[3px] border-surface transition-[width] duration-250 ease-out last:border-r-0"
              style={{ width: `${part.width}%`, backgroundColor: part.color }}
            />
          ))}
        </div>
      </div>
      {kcal !== undefined ? (
        <p className="mt-2 text-sm text-muted tabular">
          {t("kcalDay", { kcal: formatKcal(kcal, locale) })}
        </p>
      ) : null}
    </section>
  );
}
