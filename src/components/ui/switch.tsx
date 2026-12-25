"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * Switch (Base UI, role="switch"). The name comes from a wrapping <label>, which also provides the
 * 44 px touch area. Off, the track has a border and the thumb is dark; on, green with a light
 * thumb: at least 3:1 contrast in both states (WCAG 1.4.11).
 */
export function Switch({
  className,
  ...props
}: Omit<ComponentProps<typeof SwitchPrimitive.Root>, "className"> & { className?: string }) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border-2 border-muted bg-track p-0.5 transition-colors duration-200 data-checked:border-primary data-checked:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-4 rounded-full bg-muted transition-transform duration-200 data-checked:translate-x-4 data-checked:bg-on-primary" />
    </SwitchPrimitive.Root>
  );
}
