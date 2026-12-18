"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatKcal } from "@/domain/calories";
import { formatProtein, missingGrams, roundForDisplay } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { ProgressRing, type RingArc } from "./progress-ring";
import { ProteinNumber } from "./protein-number";

/**
 * The day's protein against the goal: the ring with one arc per meal in its slice color, the
 * number and the message. Below the goal it reads "Faltam X g" (never red), in an aria-live region;
 * on reaching it the track turns --accent. `compact` is the mobile bar (ring beside the number);
 * `large` the sticky column (number inside the ring). With `kcal`, the day's calories as a subtle
 * line (information only, never a goal).
 */
export function DayRing({
  total,
  target,
  segments,
  kcal,
  layout,
  className,
}: {
  total: number;
  target: number;
  /** Each meal's protein, in day order. */
  segments: readonly RingArc[];
  /** Calories of the day's foods (only with "Calorias" on). */
  kcal?: number;
  layout: "compact" | "large";
  className?: string;
}) {
  const t = useTranslations("today");
  const lang = HTML_LANG[useLocale()];
  const missing = Math.max(0, target - total);
  const reached = roundForDisplay(missing) === 0;
  const over = total - target;
  const message = !reached
    ? t("missing", { grams: missingGrams(missing) })
    : roundForDisplay(over) >= 1
      ? t("over", { grams: formatProtein(over, lang) })
      : t("reached");
  const ofTarget = t("ofTarget", { target: formatProtein(target, lang) });
  const large = layout === "large";

  const ring = (
    <ProgressRing
      arcs={segments}
      target={target}
      celebrate
      thickness={large ? 9 : 16}
      className={large ? "size-52" : "size-11"}
    >
      {large ? (
        <span className="flex flex-col items-center">
          <ProteinNumber
            value={total}
            size="xl"
            className="text-[3.25rem] font-extrabold tracking-[-0.03em]"
          />
          <span className="text-sm text-muted tabular">{ofTarget}</span>
        </span>
      ) : null}
    </ProgressRing>
  );

  return (
    <section
      aria-label={t("progressLabel")}
      className={cn(
        large ? "flex flex-col items-center gap-2 text-center" : "flex items-center gap-3",
        className,
      )}
    >
      <div
        role="progressbar"
        aria-label={t("progressLabel")}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(Math.min(total, target))}
        aria-valuetext={`${formatProtein(total, lang)} g ${ofTarget}`}
        className="inline-grid"
      >
        {ring}
      </div>
      <div className={cn("min-w-0", large && "flex flex-col items-center")}>
        {large ? null : (
          <p className="flex items-baseline gap-1.5 leading-tight">
            <ProteinNumber value={total} size="lg" />
            <span className="text-sm whitespace-nowrap text-muted tabular">{ofTarget}</span>
          </p>
        )}
        <p
          aria-live="polite"
          aria-atomic="true"
          className={cn(
            "font-semibold",
            large ? "text-lg" : "truncate text-sm leading-tight",
            reached && "text-primary",
          )}
        >
          {message}
        </p>
        {kcal !== undefined ? (
          <p className={cn("text-muted tabular", large ? "text-sm" : "truncate text-xs")}>
            {t("kcalDay", { kcal: formatKcal(kcal, lang) })}
          </p>
        ) : null}
      </div>
    </section>
  );
}
