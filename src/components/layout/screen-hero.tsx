import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/**
 * The one block of color of an app screen: its title and the number or the action the screen is
 * for. On phones it goes from edge to edge and up to the top, in place of the site header (see
 * `isAppScreen`); from md up it is a card. Whatever it cancels here is the padding of `<main>`.
 */
export function ScreenHero({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "-mx-4 -mt-6 bg-hero px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-7 text-on-hero sm:-mx-6 sm:px-6 md:mx-0 md:mt-0 md:rounded-card md:px-7 md:pt-4 [&_:focus-visible]:outline-on-hero",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** First line of the hero: the screen's title or the way back, and its actions (icon buttons). */
export function HeroBar({
  title,
  back,
  children,
}: {
  title?: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex min-h-11 items-center justify-between gap-3">
      {title ? <h1 className="text-lg font-semibold">{title}</h1> : null}
      {back ? (
        <Link
          href={back.href}
          prefetch={false}
          className="-ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-control pr-2 font-semibold text-hero-muted transition-colors duration-200 hover:text-on-hero"
        >
          <ChevronLeft aria-hidden className="size-5" />
          {back.label}
        </Link>
      ) : null}
      {children ? <div className="-mr-2.5 flex">{children}</div> : null}
    </div>
  );
}
