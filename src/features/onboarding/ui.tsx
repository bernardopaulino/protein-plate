"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { animate, m, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

// The illustration lives in components/ (public pages use it without pulling in motion)

/** A number that counts up to the new value (no animation with prefers-reduced-motion). */
export function AnimatedNumber({
  value,
  format = (n) => String(Math.round(n)),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const from = previous.current;
    previous.current = value;
    if (reduced || from === value) {
      node.textContent = format(value);
      return;
    }
    const controls = animate(from, value, {
      duration: 0.6,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (n) => {
        node.textContent = format(n);
      },
    });
    return () => controls.stop();
  }, [value, format, reduced]);

  return (
    <span ref={ref} className={cn("tabular", className)}>
      {format(value)}
    </span>
  );
}

/** Segmented control (yes or no): a radio group with a sliding background. */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  render = (v) => String(v),
  layoutId,
}: {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  render?: (value: T) => ReactNode;
  layoutId: string;
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
      className="flex w-full rounded-control border border-border bg-surface p-1"
    >
      {options.map((option) => {
        const on = option === value;
        return (
          <Radio.Root
            key={String(option)}
            value={option}
            className={cn(
              "relative flex min-h-11 flex-1 cursor-default items-center justify-center rounded-control px-2 text-base font-semibold transition-colors duration-200 select-none",
              on ? "text-on-primary" : "text-muted hover:text-text",
            )}
          >
            {on ? (
              <m.span
                layoutId={layoutId}
                aria-hidden
                className="absolute inset-0 rounded-[0.375rem] bg-primary"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
              />
            ) : null}
            <span className="relative tabular">{render(option)}</span>
          </Radio.Root>
        );
      })}
    </RadioGroup>
  );
}
