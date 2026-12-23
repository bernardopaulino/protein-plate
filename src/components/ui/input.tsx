import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Text field. `lg` is for one big number (weight, goal, protein); its width comes from outside. */
export function Input({
  className,
  scale = "md",
  ...props
}: ComponentProps<"input"> & { scale?: "md" | "lg" }) {
  return (
    <input
      className={cn(
        "w-full bg-surface transition-colors focus:border-primary",
        scale === "lg"
          ? "h-14 rounded-card border-2 border-border px-4 text-2xl font-bold tabular outline-none"
          : "h-12 rounded-control border border-border px-4 text-base",
        className,
      )}
      {...props}
    />
  );
}
