import type { ReactNode } from "react";
import { ProteinNumber } from "@/components/protein/protein-number";
import { MealGlyph } from "@/components/wheel/sector-glyph";
import type { Meal } from "@/domain/meals";

export interface StoryItem {
  id: string;
  foodId: string;
  count: number;
  name: string;
  portion: string;
  protein: number;
}

export interface StoryMeal {
  key: Meal;
  label: string;
  protein: number;
  items: StoryItem[];
}

/**
 * A meal of the example day. On phones, one line like the ones in "Refeições": the name, the protein and
 * its foods below. On desktop, a chapter as tall as the screen, next to the wheel that follows it.
 */
export function MealChapter({
  meal,
  index,
  order,
}: {
  meal: StoryMeal;
  index: number;
  /** The meals in day order (for the slice symbol). */
  order: Meal[];
}) {
  return (
    <li
      data-chapter={index}
      className="border-t border-border py-4 lg:flex lg:min-h-[72svh] lg:flex-col lg:justify-center lg:border-0 lg:py-0"
    >
      <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-start lg:gap-3">
        <p className="flex items-center gap-3">
          <MealGlyph meals={order} meal={meal.key} className="size-6 lg:size-9" />
          <span className="font-display text-lg font-bold lg:text-xl">{meal.label}</span>
        </p>
        <p>
          <ProteinNumber
            value={meal.protein}
            size="lg"
            className="lg:text-[clamp(3.25rem,5.5vw,4.5rem)] lg:leading-none"
          />
        </p>
      </div>
      <ul className="mt-1.5 flex flex-col gap-0.5 pl-9 lg:mt-5 lg:gap-0 lg:pl-0">
        {meal.items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-4 lg:border-t lg:border-border lg:py-3 lg:last:border-b"
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 lg:flex-col lg:gap-0">
              <span className="lg:font-semibold">{item.name}</span>
              <span className="text-sm text-muted">{item.portion}</span>
            </span>
            {/* On phones the meal's number is enough */}
            <ProteinNumber value={item.protein} size="md" className="max-lg:hidden" />
          </li>
        ))}
      </ul>
    </li>
  );
}

/** The last chapter: the day's total, the goal reached and what comes next. */
export function TotalChapter({
  totalLabel,
  total,
  ofTargetLabel,
  reachedLabel,
  close,
}: {
  totalLabel: string;
  total: number;
  ofTargetLabel: string;
  reachedLabel: string;
  close: ReactNode;
}) {
  return (
    <div
      data-chapter=""
      className="border-t border-border pt-4 lg:flex lg:min-h-[80svh] lg:flex-col lg:justify-center lg:border-0 lg:pt-0"
    >
      <div className="flex items-baseline justify-between gap-4 lg:block">
        <p className="font-display text-lg font-bold lg:text-xl">{totalLabel}</p>
        <p className="flex flex-wrap items-baseline gap-x-2 lg:mt-2 lg:gap-x-4">
          <ProteinNumber value={total} size="lg" className="text-primary lg:text-display" />
          <span className="text-muted tabular lg:text-2xl">{ofTargetLabel}</span>
        </p>
      </div>
      <p className="mt-3 inline-flex w-fit rounded-full bg-accent px-3 py-1 font-bold text-[#1f1b16] lg:mt-4 lg:px-4 lg:py-1.5 lg:text-lg">
        {reachedLabel}
      </p>
      <div className="mt-6 lg:mt-8">{close}</div>
    </div>
  );
}
