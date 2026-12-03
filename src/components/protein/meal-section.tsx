import { Zap } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ProteinNumber } from "./protein-number";

/**
 * One meal of the day: title, post-workout tag, the meal's protein and its target (and, with
 * "Calorias" on, the meal's calories below).
 */
export function MealSection({
  id,
  title,
  postWorkoutLabel,
  total,
  targetLabel,
  kcalLabel,
  children,
  footer,
  glyph,
  className,
}: {
  id?: string;
  title: string;
  /** Tag text, only on the post-workout meal */
  postWorkoutLabel?: string;
  total: number;
  targetLabel: string;
  /** "≈ 450 kcal" (only with "Calorias" on) */
  kcalLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** The meal's slice of the day (MealGlyph). */
  glyph?: ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-titulo` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("border-t-2 border-text pt-4", className)}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {glyph}
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h2 id={headingId} className="text-xl leading-tight font-bold">
              {title}
            </h2>
            {postWorkoutLabel ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-[#1f1b16]">
                <Zap aria-hidden className="size-3.5" />
                {postWorkoutLabel}
              </span>
            ) : null}
          </div>
        </div>
        {/* On narrow screens the target drops below the protein rather than widening the page */}
        <div className="flex flex-col items-end">
          <p className="flex flex-wrap items-baseline justify-end gap-x-1.5 text-right">
            <ProteinNumber value={total} size="md" />
            <span className="text-sm whitespace-nowrap text-muted tabular">{targetLabel}</span>
          </p>
          {kcalLabel ? (
            <p className="text-sm whitespace-nowrap text-muted tabular">{kcalLabel}</p>
          ) : null}
        </div>
      </header>
      <div className="mt-3">{children}</div>
      {footer ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">{footer}</div>
      ) : null}
    </section>
  );
}
