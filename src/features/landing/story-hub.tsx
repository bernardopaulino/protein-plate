"use client";

import { CountUp } from "./count-up";

/** The wheel's hub: the focused meal's protein or the day's total. */
export function StoryHub({
  value,
  label,
  caption,
  format,
}: {
  value: number;
  label: string;
  caption: string | null;
  format: (n: number) => string;
}) {
  return (
    // The hub lies flat like the wheel (an ellipse with the same tilt), so it doesn't hide the food
    // in front
    <div className="grid aspect-[1/0.8] w-[36%] place-items-center rounded-[50%] bg-surface text-center shadow-[0_18px_36px_-16px_rgb(31_27_22/0.5)]">
      <div className="px-2">
        <p className="truncate font-display text-[clamp(0.65rem,3.3vw,0.85rem)] font-bold text-muted lg:text-[clamp(0.85rem,1.5vw,1.2rem)]">
          {label}
        </p>
        <p className="font-display text-[clamp(1.875rem,9.7vw,2.5rem)] leading-[0.9] font-semibold tracking-[-0.04em] text-primary lg:text-[clamp(2.5rem,6.2vw,5.25rem)]">
          <CountUp value={value} format={format} />
          <span className="ml-0.5 text-[0.5em] text-muted">g</span>
        </p>
        {caption ? (
          <p className="text-[clamp(0.65rem,3.1vw,0.8rem)] font-semibold text-muted tabular lg:text-[clamp(0.8rem,1.3vw,1.05rem)]">
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  );
}
