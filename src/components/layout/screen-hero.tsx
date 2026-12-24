import type { ReactNode } from "react";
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
        "-mx-4 -mt-6 bg-hero px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-7 text-on-hero sm:-mx-6 sm:px-6 md:mx-0 md:mt-0 md:rounded-card md:px-7 md:pt-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
