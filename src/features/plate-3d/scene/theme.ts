import { useEffect, useState, type RefObject } from "react";
import { byMeal, type Meal } from "@/domain/meals";
import { EASE_OUT, cubicBezier, parseCubicBezier, type Easing } from "@/lib/easing";

/** The plate, ring and light colors, read from the CSS tokens (light or dark). */
export interface PlateColors {
  plate: string;
  track: string;
  primary: string;
  accent: string;
  /** The light coming from the ground (the page background). */
  ground: string;
}

export interface PlateTheme {
  colors: PlateColors;
  /** Each meal's slice color (--meal-*). */
  meals: Record<Meal, string>;
  ease: Easing;
}

const FALLBACK: PlateColors = {
  plate: "#ffffff",
  track: "#eae3d8",
  primary: "#2f6b3a",
  accent: "#f2b33d",
  ground: "#fbf8f3",
};

export function readPlateTheme(element: Element): PlateTheme {
  const style = getComputedStyle(element);
  const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    colors: {
      plate: token("--surface", FALLBACK.plate),
      track: token("--track", FALLBACK.track),
      primary: token("--primary", FALLBACK.primary),
      accent: token("--accent", FALLBACK.accent),
      ground: token("--bg", FALLBACK.ground),
    },
    meals: byMeal((meal) => token(`--meal-${meal}`, FALLBACK.primary)),
    ease: cubicBezier(parseCubicBezier(token("--ease-out", "")) ?? EASE_OUT),
  };
}

/**
 * The token colors on the element (null until mounted), updated when the system theme changes or
 * a .dark/.light class changes on the document.
 */
export function usePlateTheme(ref: RefObject<Element | null>): PlateTheme | null {
  const [theme, setTheme] = useState<PlateTheme | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setTheme(readPlateTheme(element));
    update();
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    return () => {
      scheme.removeEventListener("change", update);
      observer.disconnect();
    };
  }, [ref]);
  return theme;
}
