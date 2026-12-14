import { ChevronRight, Plus } from "lucide-react";
import { Illustration } from "@/components/illustration";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ProteinNumber } from "./protein-number";

/**
 * Food card: the protein per portion up front, the portion below it. `href` turns the card into a
 * link; `onAdd` shows the add button.
 */
export function FoodCard({
  name,
  image,
  portionLabel,
  protein,
  meta,
  badge,
  href,
  renderLink,
  onAdd,
  addLabel,
  className,
}: {
  name: string;
  /** Food illustration (decorative) */
  image?: string;
  portionLabel: string;
  protein: number;
  /** Secondary line (e.g. category · ease) */
  meta?: string;
  badge?: ReactNode;
  href?: string;
  /** Router link (the component doesn't know about next-intl) */
  renderLink?: (props: { href: string; className: string; children: ReactNode }) => ReactNode;
  onAdd?: () => void;
  addLabel?: string;
  className?: string;
}) {
  const body = (
    <>
      {image ? (
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-bg">
          <Illustration src={image} size={32} />
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        <p className="truncate text-sm text-muted">{portionLabel}</p>
        {meta ? <p className="mt-0.5 truncate text-xs text-muted">{meta}</p> : null}
        {badge ? <div className="mt-1">{badge}</div> : null}
      </div>
      <ProteinNumber value={protein} size="lg" className="shrink-0" />
    </>
  );

  const base =
    "flex min-h-16 items-center gap-3 border-t border-border py-3 transition-colors duration-200";

  if (href && renderLink) {
    return renderLink({
      href,
      className: cn(base, "group/food hover:border-primary", className),
      children: (
        <>
          {body}
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-muted transition-transform duration-200 ease-out group-hover/food:translate-x-0.5 group-hover/food:text-primary"
          />
        </>
      ),
    });
  }

  return (
    <div className={cn(base, className)}>
      {body}
      {onAdd ? (
        <button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary transition-[filter,transform] duration-150 hover:brightness-110 active:scale-95"
        >
          <Plus aria-hidden className="size-5" />
        </button>
      ) : null}
    </div>
  );
}
