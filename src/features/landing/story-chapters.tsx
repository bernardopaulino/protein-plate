import type { ReactNode } from "react";
import { Illustration } from "@/components/illustration";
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
  image: string;
}

export interface StoryMeal {
  key: Meal;
  label: string;
  protein: number;
  items: StoryItem[];
}

/** A meal's chapter: its name, protein and foods. */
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
    <li data-chapter={index} className="flex flex-col justify-center lg:min-h-[72svh]">
      <div>
        <p className="flex items-center gap-3">
          <MealGlyph meals={order} meal={meal.key} className="size-9" />
          <span className="font-display text-xl font-bold">{meal.label}</span>
        </p>
        <p className="mt-3">
          <ProteinNumber
            value={meal.protein}
            size="hero"
            className="text-[clamp(3.25rem,5.5vw,4.5rem)] leading-none"
          />
        </p>
        <ul className="mt-5 flex flex-col">
          {meal.items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-4 border-t border-border py-3 last:border-b"
            >
              <Illustration src={item.image} size={44} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{item.name}</span>
                <span className="text-sm text-muted">{item.portion}</span>
              </span>
              <ProteinNumber value={item.protein} size="md" />
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

/** The last chapter: the day's total, the goal reached and the closing. */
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
    <div data-chapter="" className="mt-14 flex flex-col justify-center lg:mt-0 lg:min-h-[80svh]">
      <p className="font-display text-xl font-bold">{totalLabel}</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-4">
        <ProteinNumber value={total} size="hero" className="text-display text-primary" />
        <span className="text-2xl text-muted tabular">{ofTargetLabel}</span>
      </p>
      <p className="mt-4 inline-flex w-fit rounded-full bg-accent px-4 py-1.5 text-lg font-bold text-[#1f1b16]">
        {reachedLabel}
      </p>
      <div className="mt-8">{close}</div>
    </div>
  );
}
