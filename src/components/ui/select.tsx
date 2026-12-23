import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * The native select (the phone's own picker, never overflows the screen) dressed as the other
 * controls. `className` styles the select; `wrapperClassName`, the box that holds the arrow.
 */
export function Select({
  className,
  wrapperClassName,
  ...props
}: ComponentProps<"select"> & { wrapperClassName?: string }) {
  return (
    <span className={cn("relative block min-w-0", wrapperClassName)}>
      <select
        className={cn(
          "h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-control border border-border bg-surface pr-10 pl-4 text-sm font-semibold text-text transition-colors duration-200 hover:border-primary/50",
          className,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted"
      />
    </span>
  );
}
