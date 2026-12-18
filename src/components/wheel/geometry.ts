/**
 * Wheel geometry (SVG): angles in degrees from the top, clockwise, centered at (0, 0). No React:
 * serves both the big wheel and the small slices.
 */

/**
 * Rounded to 3 decimals: Math.sin/cos can differ in the last digit between the server's runtime and
 * the browser, and an unrounded coordinate then breaks hydration (the SVG attributes don't match).
 */
export function polar(radius: number, degrees: number): [number, number] {
  const a = (degrees * Math.PI) / 180;
  return [f(radius * Math.sin(a)), f(-radius * Math.cos(a))];
}

function f(n: number): number {
  // + 0 turns -0 into 0, so "-0" never ends up in an attribute
  return Number(n.toFixed(3)) + 0;
}

/** A slice between two radii (ring) or down to the center (inner = 0). */
export function wedgePath(inner: number, outer: number, start: number, end: number): string {
  const large = end - start > 180 ? 1 : 0;
  if (end - start >= 359.999) {
    // Full wheel: two half arcs (a single SVG arc can't close a full circle)
    const [ox, oy] = polar(outer, 0);
    const [bx, by] = polar(outer, 180);
    const outerRing = `M${f(ox)} ${f(oy)}A${outer} ${outer} 0 1 1 ${f(bx)} ${f(by)}A${outer} ${outer} 0 1 1 ${f(ox)} ${f(oy)}Z`;
    if (inner <= 0) return outerRing;
    const [ix, iy] = polar(inner, 0);
    const [jx, jy] = polar(inner, 180);
    return `${outerRing}M${f(ix)} ${f(iy)}A${inner} ${inner} 0 1 0 ${f(jx)} ${f(jy)}A${inner} ${inner} 0 1 0 ${f(ix)} ${f(iy)}Z`;
  }
  const [x0, y0] = polar(outer, start);
  const [x1, y1] = polar(outer, end);
  if (inner <= 0) {
    return `M0 0L${f(x0)} ${f(y0)}A${outer} ${outer} 0 ${large} 1 ${f(x1)} ${f(y1)}Z`;
  }
  const [x2, y2] = polar(inner, end);
  const [x3, y3] = polar(inner, start);
  return `M${f(x0)} ${f(y0)}A${outer} ${outer} 0 ${large} 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${inner} ${inner} 0 ${large} 0 ${f(x3)} ${f(y3)}Z`;
}

/** The bounds of n equal sectors (starting at the top). */
export function sectorAngles(count: number): { start: number; end: number; mid: number }[] {
  const span = 360 / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => ({
    start: i * span,
    end: (i + 1) * span,
    mid: (i + 0.5) * span,
  }));
}
