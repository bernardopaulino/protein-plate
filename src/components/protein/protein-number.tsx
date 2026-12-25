import { useLocale } from "next-intl";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";

const SIZES = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-2xl",
  xl: "text-[2.75rem] leading-none",
  hero: "text-figure",
} as const;

/**
 * The protein number (visual signature): large, tabular, with a smaller unit. Rounds only for
 * display (whole numbers from 10 g up).
 */
export function ProteinNumber({
  value,
  size = "md",
  prefix,
  className,
  unitClassName,
}: {
  value: number;
  size?: keyof typeof SIZES;
  /** E.g. "+" in suggestions */
  prefix?: string;
  className?: string;
  unitClassName?: string;
}) {
  const locale = useLocale();
  return (
    <span className={cn("font-display font-bold tracking-tight tabular", SIZES[size], className)}>
      {prefix}
      {formatProtein(value, HTML_LANG[locale])}
      <span className={cn("ml-0.5 text-[0.55em] font-semibold text-muted", unitClassName)}>g</span>
    </span>
  );
}
