"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { Plate } from "@/components/protein/plate";
import { ProteinNumber } from "@/components/protein/protein-number";
import type { Meal } from "@/domain/meals";
import { cn } from "@/lib/cn";
import { MealBadge } from "./meal-badge";

/** The id of a meal's line: where the focus goes when what had it is gone from below. */
export const mealRowId = (meal: Meal) => `refeicao-${meal}`;

/**
 * A meal in one line: its plate, its foods (or its recipe) and its protein. A tap opens it in
 * place, with what can be done (`children`).
 */
export function MealSection({
  meal,
  title,
  badge,
  image,
  foods,
  recipeTitle,
  busy,
  protein,
  missing,
  kcalLabel,
  open,
  onToggle,
  children,
}: {
  meal: Meal;
  title: string;
  badge?: string;
  /** Null: an empty plate. */
  image: string | null;
  /** The names of the meal's foods, or "Ainda nada aqui." */
  foods: string;
  /** The recipe it has in place of the foods: always whole, also when open. */
  recipeTitle?: string;
  /** Its recipe is being made. */
  busy: boolean;
  protein: number;
  /** Whole grams still missing in this meal; undefined when there is nothing to say. */
  missing?: number;
  kcalLabel?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("mealsScreen");
  const panelId = useId();
  return (
    <li>
      <button
        type="button"
        id={mealRowId(meal)}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="flex min-h-21 w-full items-center gap-3 py-4 text-left"
      >
        <Plate image={image} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-display text-xl leading-tight font-semibold tracking-[-0.02em]">
              {title}
            </span>
            {badge ? <MealBadge label={badge} /> : null}
          </span>
          {busy && !open ? (
            <span className="mt-1 block text-muted">{t("generating")}</span>
          ) : recipeTitle ? (
            <span className="mt-1 block leading-snug text-muted">{recipeTitle}</span>
          ) : (
            <span className={cn("mt-1 block text-muted", open ? "sr-only" : "truncate")}>
              {foods}
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <ProteinNumber value={protein} className="text-[1.75rem] leading-none font-semibold" />
          {missing !== undefined ? (
            <span className="mt-1 text-sm text-muted tabular">
              {t("mealMissing", { grams: missing })}
            </span>
          ) : null}
          {kcalLabel ? (
            <span className="mt-1 text-xs whitespace-nowrap text-muted tabular">{kcalLabel}</span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-5 shrink-0 text-muted transition-transform duration-200 ease-out",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? (
        // Opens by growing, where the browser can (starting:); the meals below follow it
        <section
          id={panelId}
          aria-label={title}
          className="grid grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-out starting:grid-rows-[0fr]"
        >
          <div className="min-h-0 overflow-clip [overflow-clip-margin:4px]">
            <div className="pb-5">{children}</div>
          </div>
        </section>
      ) : null}
    </li>
  );
}
