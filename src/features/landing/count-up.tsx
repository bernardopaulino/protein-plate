"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

const DURATION_MS = 900;

/**
 * The app's curve (--ease-out: cubic-bezier(0.2, 0.8, 0.2, 1)), approximated by a cubic ease-out.
 */
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * A number that counts up to the new value with requestAnimationFrame, without the motion library
 * (which stays out of the public pages' JavaScript). With prefers-reduced-motion it shows the value
 * at once.
 */
export function CountUp({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const from = previous.current;
    previous.current = value;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || from === value) {
      node.textContent = format(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      node.textContent = format(from + (value - from) * easeOut(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, format]);

  return (
    <span ref={ref} className={cn("tabular", className)}>
      {format(value)}
    </span>
  );
}
