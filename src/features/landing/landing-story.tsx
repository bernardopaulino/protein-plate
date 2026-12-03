"use client";

import { useLocale } from "next-intl";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { mealColor } from "@/components/wheel/sector-glyph";
import { Wheel } from "@/components/wheel/wheel";
import type { PlateItem } from "@/domain/plate-layout";
import { formatProtein } from "@/domain/protein";
import { LazyPlate3D } from "@/features/plate-3d/lazy-plate";
import { canUse3D, whenIdleAfterLcp } from "@/features/plate-3d/support";
import { DEFAULT_VIEW } from "@/features/plate-3d/view";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { MealChapter, TotalChapter, type StoryMeal } from "./story-chapters";
import { StoryHub } from "./story-hub";
import { useStoryChapter } from "./use-story-chapter";

export type { StoryMeal } from "./story-chapters";

/** The wheel tilts like a plate seen from the table; the 3D uses the same tilt. */
const TILT_DEG = 38;
const ELEVATION = Math.asin(Math.cos((TILT_DEG * Math.PI) / 180));
const DESKTOP = "(min-width: 64rem)";
/** The 3D plate framed with some margin, so the rim labels (SVG, on top) stay outside it. */
const PLATE_FRAME = 1.12;

/**
 * The home page story: the hero and the example day on the left; the sticky wheel on the right,
 * which turns to bring the meal being read to the front, lights its slice and dims the others, and
 * at the end shows the whole day. On desktop (lg), after the LCP and once the browser is idle, the
 * wheel becomes the 3D plate with the day's foods; on mobile the SVG wheel stays, below the title,
 * without loading three. The text is the source of truth: the wheel is decorative.
 */
export function LandingStory({
  hero,
  title,
  caption,
  totalLabel,
  reachedLabel,
  ofTargetLabel,
  meals,
  total,
  target,
  close,
}: {
  hero: ReactNode;
  title: string;
  caption: string;
  totalLabel: string;
  reachedLabel: string;
  /** "de 160 g" */
  ofTargetLabel: string;
  meals: StoryMeal[];
  total: number;
  target: number;
  /** The closing of the total chapter (the button). */
  close: ReactNode;
}) {
  const lang = HTML_LANG[useLocale()];
  const format = useCallback((n: number) => formatProtein(n, lang), [lang]);
  const order = useMemo(() => meals.map((m) => m.key), [meals]);
  const { active, rotation, chapters } = useStoryChapter(meals.length);

  // The 3D plate: desktop only, after the LCP, with WebGL and without data saver
  const [show3D, setShow3D] = useState(false);
  const [ready3D, setReady3D] = useState(false);
  useEffect(() => {
    if (!window.matchMedia(DESKTOP).matches) return;
    return whenIdleAfterLcp(() => {
      if (canUse3D()) setShow3D(true);
    });
  }, []);

  const plateItems = useMemo<PlateItem[]>(
    () =>
      meals.flatMap((m) =>
        m.items.map((i) => ({ id: i.id, meal: m.key, foodId: i.foodId, count: i.count })),
      ),
    [meals],
  );
  const span = (Math.PI * 2) / Math.max(1, meals.length);
  const view = useMemo(
    () => (active === null ? DEFAULT_VIEW : { yaw: -Math.PI + (active + 0.5) * span, pitch: 0 }),
    [active, span],
  );

  const sectors = meals.map((m) => ({
    key: m.key,
    color: mealColor(m.key),
    foods: m.items.map((i) => i.image),
    label: m.label,
  }));
  const focus = active === null ? null : meals[active]!;
  const hubValue = focus ? focus.protein : total;
  const hubLabel = focus ? focus.label : totalLabel;
  const hubCaption = focus ? null : ofTargetLabel;

  const hub = <StoryHub value={hubValue} label={hubLabel} caption={hubCaption} format={format} />;

  const wheelProps = {
    sectors,
    progress: total / target,
    reached: total >= target,
    active,
    rotation,
    tilt: TILT_DEG,
  };

  return (
    <div className="landing-bleed lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 xl:gap-20">
      <div>
        <div className="flex flex-col justify-center lg:min-h-[calc(100svh-4rem)] lg:py-10">
          {hero}
        </div>

        {/* Mobile and tablet: the wheel below the title (SVG, no three) */}
        <div aria-hidden className="mx-auto mt-10 w-[min(100%,26rem)] lg:hidden">
          <Wheel {...wheelProps} active={null} rotation={0} tilt={28} idPrefix="roda-m">
            {hub}
          </Wheel>
        </div>

        <section aria-labelledby="dia-exemplo" className="mt-16 lg:mt-0">
          <h2
            id="dia-exemplo"
            className="text-[2rem] leading-tight font-extrabold lg:text-[2.75rem]"
          >
            {title}
          </h2>
          <p className="mt-2 text-lg text-muted">{caption}</p>

          <div ref={chapters}>
            <ol className="mt-8 flex flex-col gap-12 lg:mt-0 lg:gap-0">
              {meals.map((meal, i) => (
                <MealChapter key={meal.key} meal={meal} index={i} order={order} />
              ))}
            </ol>
            <TotalChapter
              totalLabel={totalLabel}
              total={total}
              ofTargetLabel={ofTargetLabel}
              reachedLabel={reachedLabel}
              close={close}
            />
          </div>
        </section>
      </div>

      {/* Desktop: the sticky wheel alongside, turning as you read (3D once three arrives) */}
      <div aria-hidden className="hidden lg:block">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
          <div className="relative w-[118%] shrink-0">
            <Wheel
              {...wheelProps}
              idPrefix="roda-d"
              className={cn(
                "transition-opacity duration-700 ease-out",
                ready3D && "[&_.wheel-svg]:opacity-0",
              )}
            >
              {hub}
            </Wheel>
            {show3D ? (
              <LazyPlate3D
                items={plateItems}
                meals={order}
                total={total}
                target={target}
                dropInitial
                view={view}
                smoothView
                activeSector={active}
                elevation={ELEVATION}
                frame={PLATE_FRAME}
                className={cn(
                  "absolute inset-0 -z-10 transition-opacity duration-700 ease-out",
                  ready3D ? "opacity-100" : "opacity-0",
                )}
                onReady={() => setReady3D(true)}
                onUnavailable={() => {
                  setShow3D(false);
                  setReady3D(false);
                }}
              />
            ) : null}
            {ready3D ? (
              <Wheel
                {...wheelProps}
                layer="labels"
                idPrefix="roda-3d"
                className="pointer-events-none absolute inset-0"
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
