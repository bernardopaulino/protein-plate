import { Zap } from "lucide-react";

/** The pre- or post-workout tag: --accent only as a background, with the fixed ink on top. */
export function MealBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-[#1f1b16]">
      <Zap aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}
