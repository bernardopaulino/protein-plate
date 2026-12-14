"use client";

import { Check } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { Illustration } from "@/components/illustration";
import { cn } from "@/lib/cn";

/** The "selected" mark, which appears with a small spring. */
export function CheckBadge({ on, className }: { on: boolean; className?: string }) {
  return (
    <m.span
      aria-hidden
      initial={false}
      animate={on ? { scale: 1, opacity: 1 } : { scale: 0.4, opacity: 0 }}
      transition={{ type: "spring", stiffness: 500, damping: 28 }}
      className={cn(
        "flex size-6 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm",
        className,
      )}
    >
      <Check className="size-4" strokeWidth={3} />
    </m.span>
  );
}

/**
 * Large choice card (diet, intensity, meals, equipment). `role`: radio (single choice) or checkbox
 * (multiple); the surrounding group provides the name.
 */
export function OptionCard({
  selected,
  onSelect,
  image,
  title,
  detail,
  role = "radio",
  compact = false,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  image?: string;
  title: string;
  detail?: ReactNode;
  role?: "radio" | "checkbox";
  compact?: boolean;
  children?: ReactNode;
}) {
  return (
    <m.button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onSelect}
      whileTap={{ scale: 0.97 }}
      className={cn(
        "relative flex w-full items-center gap-3 rounded-card border-2 bg-surface text-left transition-[border-color,background-color,box-shadow] duration-200 ease-out",
        compact ? "min-h-14 px-3 py-2" : "min-h-20 px-3 py-3 sm:px-4",
        selected
          ? "border-primary bg-primary-soft shadow-[0_6px_20px_-12px_var(--primary)]"
          : "border-border hover:border-primary/50",
      )}
    >
      {/* On mobile, the check moves to the illustration's corner: in two columns, the text needs
          the full width ("Breakfast", "Micro-ondas") */}
      <span className="relative shrink-0">
        <Illustration
          src={image}
          size={compact ? 36 : 48}
          className={compact ? undefined : "max-sm:size-10"}
        />
        <CheckBadge on={selected} className="absolute -right-1.5 -bottom-1 size-5 sm:hidden" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[0.9375rem] leading-tight font-semibold hyphens-auto sm:text-base">
          {title}
        </span>
        {detail ? <span className="text-sm text-muted">{detail}</span> : null}
        {children}
      </span>
      <CheckBadge on={selected} className="shrink-0 max-sm:hidden" />
    </m.button>
  );
}
