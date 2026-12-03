import { FOOD_SECTIONS, type FoodSection } from "@/domain/food-groups";
import type { Meal } from "@/domain/meals";
import { cn } from "@/lib/cn";
import { polar, sectorAngles, wedgePath } from "./geometry";

/**
 * A small wheel (the slice mark): `parts` equal sectors, those in `filled` lit. Decorative; the
 * adjacent text says the same.
 */
export function SectorGlyph({
  parts,
  filled,
  color = "var(--primary)",
  className,
}: {
  parts: number;
  /** Lit indices (e.g. [2] = only the third; [0, 1] = the first two). */
  filled: readonly number[];
  color?: string;
  className?: string;
}) {
  const angles = sectorAngles(parts);
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="-12 -12 24 24"
      className={cn("size-7 shrink-0", className)}
    >
      {angles.map((a, i) => (
        <path
          key={a.start}
          d={wedgePath(0, 11.5, a.start, a.end)}
          fill={filled.includes(i) ? color : "var(--track)"}
        />
      ))}
      {parts > 1
        ? angles.map((a) => {
            const [x, y] = polar(12, a.start);
            return (
              <line
                key={`s${a.start}`}
                x1={0}
                y1={0}
                x2={x}
                y2={y}
                stroke="var(--bg)"
                strokeWidth={1.6}
              />
            );
          })
        : null}
    </svg>
  );
}

/** The color of a meal's slice. */
export function mealColor(meal: Meal): string {
  return `var(--meal-${meal})`;
}

/** A meal's slice of the day (e.g. lunch is the 2nd of 4). */
export function MealGlyph({
  meals,
  meal,
  className,
}: {
  meals: readonly Meal[];
  meal: Meal;
  className?: string;
}) {
  return (
    <SectorGlyph
      parts={meals.length}
      filled={[meals.indexOf(meal)]}
      color={mealColor(meal)}
      className={className}
    />
  );
}

/** A food group's slice on the five-section wheel ("all" lights the whole wheel). */
export function SectionGlyph({
  section,
  className,
}: {
  section: FoodSection | "all";
  className?: string;
}) {
  const all = section === "all";
  return (
    <SectorGlyph
      parts={FOOD_SECTIONS.length}
      filled={all ? FOOD_SECTIONS.map((_, i) => i) : [FOOD_SECTIONS.indexOf(section)]}
      color={all ? "var(--primary)" : `var(--group-${section})`}
      className={className}
    />
  );
}
