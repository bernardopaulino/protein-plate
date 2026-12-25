"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * One choice among a few, on the green block of a screen (the meal of a recipe, the group of the
 * catalog). They wrap instead of scrolling, so every option is in sight.
 */
export function HeroChoices<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  className,
  ...name
}: {
  options: readonly { value: T; label: string }[];
  /** Null: nothing is chosen (the group is off). */
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
} & Pick<ComponentProps<"div">, "aria-label" | "aria-labelledby">) {
  return (
    <RadioGroup
      {...name}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
      disabled={disabled}
      className={cn(
        "flex flex-wrap gap-2 transition-opacity duration-200 data-disabled:opacity-50",
        className,
      )}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className={cn(
            "inline-flex min-h-11 cursor-default items-center rounded-control px-4 font-semibold transition-colors duration-200 select-none",
            option.value === value ? "bg-accent text-[#1f1b16]" : "bg-hero-track text-on-hero",
          )}
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
