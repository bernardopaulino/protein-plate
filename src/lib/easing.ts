/**
 * Animation curves from the CSS tokens (`--ease-out: cubic-bezier(...)`), so the 3D moves with
 * the same curve as the rest of the app. No dependencies: also serves the plate scene outside Next.
 */

export type Easing = (t: number) => number;

/** The default curve, same as `--ease-out` in globals.css. */
export const EASE_OUT: readonly [number, number, number, number] = [0.2, 0.8, 0.2, 1];

/** Parses "cubic-bezier(a, b, c, d)"; returns null if it isn't a valid curve. */
export function parseCubicBezier(value: string): [number, number, number, number] | null {
  const args = /^\s*cubic-bezier\(([^)]*)\)\s*$/.exec(value)?.[1];
  if (args === undefined) return null;
  const [x1, y1, x2, y2, ...extra] = args.split(",").map((p) => Number(p.trim()));
  if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) return null;
  if (extra.length > 0 || ![x1, y1, x2, y2].every(Number.isFinite)) return null;
  if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) return null;
  return [x1, y1, x2, y2];
}

/** The curve function (x is time from 0 to 1; solved by bisection, which always converges). */
export function cubicBezier([x1, y1, x2, y2]: readonly [number, number, number, number]): Easing {
  const at = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  return (time) => {
    if (time <= 0) return 0;
    if (time >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = time;
    for (let i = 0; i < 30; i++) {
      t = (lo + hi) / 2;
      if (at(x1, x2, t) < time) lo = t;
      else hi = t;
    }
    return at(y1, y2, t);
  };
}
