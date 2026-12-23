"use client";

import { Checkbox } from "@base-ui/react/checkbox";
import { Radio } from "@base-ui/react/radio";
import { Check } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { UiIcon, type UiIconName } from "@/components/ui-icon";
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

type OptionCardProps = {
  selected: boolean;
  icon?: UiIconName;
  title: string;
  detail?: ReactNode;
  compact?: boolean;
} & (
  | {
      /** Single choice: goes inside a Base UI `RadioGroup`, which holds the value. */
      role: "radio";
      value: string | number;
    }
  | {
      /** Multiple choice: each card turns on and off by itself. */
      role: "checkbox";
      onSelect: () => void;
    }
);

/**
 * Large choice card (diet, intensity, meals, equipment), a radio or a checkbox from Base UI; the
 * surrounding group provides the name.
 */
export function OptionCard(props: OptionCardProps) {
  const { selected, icon, title, detail, compact = false } = props;
  const className = cn(
    "relative flex w-full cursor-default items-center gap-3 rounded-card border bg-surface text-left transition-[border-color,background-color,box-shadow] duration-200 ease-out select-none",
    compact ? "min-h-14 px-3 py-2" : "min-h-20 px-3 py-3 sm:px-4",
    selected ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50",
  );
  const content = (
    <>
      {/* On mobile, the check moves to the illustration's corner: in two columns, the text needs
          the full width ("Breakfast", "Micro-ondas") */}
      <span className="relative shrink-0">
        {icon ? (
          <span className="grid size-10 place-items-center rounded-control bg-bg">
            <UiIcon name={icon} className={selected ? "text-primary" : undefined} />
          </span>
        ) : null}
        <CheckBadge on={selected} className="absolute -right-1.5 -bottom-1 size-5 sm:hidden" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[0.9375rem] leading-tight font-semibold hyphens-auto sm:text-base">
          {title}
        </span>
        {detail ? <span className="text-sm text-muted">{detail}</span> : null}
      </span>
      <CheckBadge on={selected} className="shrink-0 max-sm:hidden" />
    </>
  );
  return props.role === "radio" ? (
    <Radio.Root value={props.value} className={className}>
      {content}
    </Radio.Root>
  ) : (
    <Checkbox.Root checked={selected} onCheckedChange={props.onSelect} className={className}>
      {content}
    </Checkbox.Root>
  );
}
