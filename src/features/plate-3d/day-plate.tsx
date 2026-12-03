"use client";

import { ChevronDown, UtensilsCrossed } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import type { Meal } from "@/domain/meals";
import { PLATE, type PlateItem } from "@/domain/plate-layout";
import { formatCount, formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { LazyPlate3D } from "./lazy-plate";
import { canUse3D, mightUse3D } from "./support";

const DESKTOP = "(min-width: 1024px)";

/** lg and up (the plate goes in the sticky column); null until known, on the client. */
function useDesktop(): boolean | null {
  const [desktop, setDesktop] = useState<boolean | null>(null);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}

/**
 * The day's plate on "O meu dia": on desktop (lg) in the sticky column, below the day's ring; on
 * mobile behind "Ver o prato" in the day's bar, closed by default (three is only requested on
 * open). Both spots exist in the HTML, but only one has a canvas at a time. Without WebGL or with
 * data saver on, nothing shows.
 */
export function DayPlate({
  placement,
  items,
  meals,
  total,
  target,
  foodName,
  className,
}: {
  placement: "sidebar" | "collapsible";
  items: readonly PlateItem[];
  meals: readonly Meal[];
  total: number;
  target: number;
  foodName: (foodId: string) => string;
  className?: string;
}) {
  const t = useTranslations("plate3d");
  const lang = HTML_LANG[useLocale()];
  const desktop = useDesktop();
  const [supported, setSupported] = useState(false);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const tt = useTranslations("today");

  useEffect(() => {
    // Browser only, after hydration. On desktop the plate shows right away, so the full check (with
    // a WebGL context) runs now; on mobile, only when the block is opened
    const shownNow = placement === "sidebar" && window.matchMedia(DESKTOP).matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(shownNow ? canUse3D() : mightUse3D());
  }, [placement]);

  // The "×N" caption: items with more portions than pieces on the plate
  const legend = useMemo(
    () =>
      items
        .filter((i) => i.count > PLATE.maxPiecesPerItem)
        .map((i) => `${foodName(i.foodId)} ×${formatCount(i.count, lang)}`),
    [items, foodName, lang],
  );

  if (!supported || desktop === null) return null;
  const active = placement === "sidebar" ? desktop : !desktop;
  if (!active) return null;

  const plate = (
    <>
      <div className="relative">
        <LazyPlate3D
          items={items}
          meals={meals}
          total={total}
          target={target}
          className="aspect-square w-full"
          onReady={() => setReady(true)}
          onUnavailable={() => setSupported(false)}
        />
        {/* The wheel hub: the day's total (the HTML DayRing remains the source of truth). In the
            side column the ring right above says it already */}
        {ready && placement !== "sidebar" ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="grid aspect-[1/0.8] w-[27%] place-items-center rounded-[50%] bg-surface text-center shadow-[0_12px_26px_-14px_rgb(31_27_22/0.5)]">
              <div>
                <p className="font-display text-[clamp(1.5rem,3.2vw,2.25rem)] leading-none font-extrabold tracking-[-0.03em] text-primary tabular">
                  {formatProtein(total, lang)}
                  <span className="ml-0.5 text-[0.5em] text-muted">g</span>
                </p>
                <p className="mt-0.5 text-xs text-muted tabular">
                  {tt("ofTarget", { target: formatProtein(target, lang) })}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>
      {legend.length > 0 ? (
        <p aria-hidden className="px-1 text-center text-sm text-muted">
          {legend.join(" · ")}
        </p>
      ) : null}
    </>
  );

  if (placement === "sidebar") {
    return <div className={cn("flex flex-col gap-1", className)}>{plate}</div>;
  }

  // A pill in the day's bar; the plate opens as a card right below the bar (positioned against the
  // nearest positioned ancestor, the bar itself)
  return (
    <details
      className={cn("group", className)}
      onToggle={(e) => {
        const next = e.currentTarget.open;
        if (next && !canUse3D()) {
          setSupported(false);
          return;
        }
        setOpen(next);
      }}
    >
      {/* Below 380 px only the icon shows (the text stays for screen readers) */}
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-semibold transition-colors duration-200 hover:bg-primary-soft max-[379px]:w-11 max-[379px]:px-0 [&::-webkit-details-marker]:hidden">
        <UtensilsCrossed aria-hidden className="size-5 min-[380px]:hidden" />
        <ChevronDown
          aria-hidden
          className="size-4 text-muted transition-transform duration-200 group-open:rotate-180 max-[379px]:hidden"
        />
        <span className="group-open:hidden max-[379px]:sr-only">{t("dayToggle")}</span>
        <span className="hidden group-open:inline max-[379px]:sr-only">{t("dayClose")}</span>
      </summary>
      {open ? (
        <div className="absolute inset-x-0 top-full mt-2 flex flex-col gap-1 rounded-[1.75rem] border border-border bg-surface p-2 pb-3 shadow-[0_24px_44px_-26px_rgb(31_27_22/0.45)]">
          {plate}
        </div>
      ) : null}
    </details>
  );
}
