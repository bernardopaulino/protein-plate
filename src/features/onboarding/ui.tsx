"use client";

import { animate, m, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { Illustration } from "@/components/illustration";
import { cn } from "@/lib/cn";

// A ilustração vive em components/ (as páginas públicas usam-na sem trazer o motion)
export { Illustration };

/** Número que conta até ao valor novo (sem animação com prefers-reduced-motion). */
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

/** Seletor segmentado (número de refeições, tempo): botões com aria-pressed e um fundo que desliza. */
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
    <div
      role="radiogroup"
      aria-label={label}
      className="flex w-full rounded-full border border-border bg-surface p-1"
    >
      {options.map((option) => {
        const on = option === value;
        return (
          <button
            key={String(option)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(option)}
            className={cn(
              "relative min-h-11 flex-1 rounded-full px-2 text-base font-semibold transition-colors duration-200",
              on ? "text-on-primary" : "text-muted hover:text-text",
            )}
          >
            {on ? (
              <m.span
                layoutId={layoutId}
                aria-hidden
                className="absolute inset-0 rounded-full bg-primary"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
              />
            ) : null}
            <span className="relative tabular">{render(option)}</span>
          </button>
        );
      })}
    </div>
  );
}
