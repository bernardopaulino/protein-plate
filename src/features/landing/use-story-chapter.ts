"use client";

import { useEffect, useRef, useState } from "react";

/** The rotation (degrees) that brings slice `index` to the front (the tilted wheel's bottom). */
function frontRotation(index: number, count: number): number {
  return 180 - ((index + 0.5) * 360) / count;
}

/** The shortest step between two rotations (the wheel never does a full turn to get there). */
function nearest(previous: number, target: number): number {
  const delta = ((((target - previous) % 360) + 540) % 360) - 180;
  return previous + delta;
}

/**
 * The chapter in the middle of the screen (the meal index, or null for the hero and the total) and
 * the wheel rotation that brings it to the front. Chapters are the children of `chapters` with
 * `data-chapter`.
 */
export function useStoryChapter(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const [rotation, setRotation] = useState(0);
  const chapters = useRef<HTMLDivElement>(null);

  // The meal in the middle of the screen drives the wheel (scrolling is the crank)
  useEffect(() => {
    const root = chapters.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const value =
            entry.target instanceof HTMLElement ? entry.target.dataset.chapter : undefined;
          const index = value === undefined || value === "" ? null : Number(value);
          setActive(index !== null && index < count ? index : null);
        }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    root.querySelectorAll("[data-chapter]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- accumulates the previous rotation
    setRotation((previous) =>
      nearest(previous, active === null ? 0 : frontRotation(active, count)),
    );
  }, [active, count]);

  return { active, rotation, chapters };
}
