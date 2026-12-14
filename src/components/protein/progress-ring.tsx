import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface RingArc {
  key: string;
  value: number;
  /** The slice color (e.g. "var(--meal-almoco)"). */
  color: string;
}

const VIEWBOX = 100;
/** Space between two arcs, in viewBox units along the ring. */
const ARC_GAP = 2.5;

/** Where each arc starts and how much of it shows, along a ring of the given length. */
function layoutArcs(arcs: readonly RingArc[], target: number, circumference: number) {
  const shown = arcs.filter((arc) => arc.value > 0);
  const total = shown.reduce((sum, arc) => sum + arc.value, 0);
  const scale = target > 0 && total > 0 ? Math.min(1, total / target) / total : 0;
  const gap = shown.length > 1 ? ARC_GAP : 0;
  const lengths = shown.map((arc) => arc.value * scale * circumference);
  return shown.map((arc, i) => ({
    ...arc,
    start: lengths.slice(0, i).reduce((sum, length) => sum + length, 0),
    visible: Math.max(0, (lengths[i] ?? 0) - gap),
  }));
}

/**
 * The logo's ring as a gauge: it fills clockwise from the top up to the target, one arc per meal
 * in its slice color (scaled to fit once past the target). With `celebrate`, reaching the target
 * turns the track to --accent (background only, as everywhere). Decorative: the number next to it
 * (or `children`, centered inside) is what gets read.
 */
export function ProgressRing({
  arcs,
  target,
  thickness = 12,
  celebrate = false,
  className,
  children,
}: {
  arcs: readonly RingArc[];
  target: number;
  /** Stroke width in viewBox units (the ring is 100 wide). */
  thickness?: number;
  celebrate?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const radius = (VIEWBOX - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = arcs.reduce((sum, arc) => sum + Math.max(0, arc.value), 0);
  const reached = celebrate && target > 0 && total >= target;
  const drawn = layoutArcs(arcs, target, circumference);

  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)}>
      <svg
        aria-hidden
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        className="col-start-1 row-start-1 size-full -rotate-90"
      >
        <circle
          cx={VIEWBOX / 2}
          cy={VIEWBOX / 2}
          r={radius}
          fill="none"
          strokeWidth={thickness}
          className={cn(
            "transition-[stroke] duration-300 ease-out",
            reached ? "stroke-accent" : "stroke-track",
          )}
        />
        {drawn.map((arc) => (
          <circle
            key={arc.key}
            cx={VIEWBOX / 2}
            cy={VIEWBOX / 2}
            r={radius}
            fill="none"
            stroke={arc.color}
            strokeWidth={thickness}
            className="transition-[stroke-dasharray,stroke-dashoffset] duration-250 ease-out"
            style={{
              strokeDasharray: `${arc.visible} ${circumference}`,
              strokeDashoffset: -arc.start,
            }}
          />
        ))}
      </svg>
      {children ? (
        <span className="col-start-1 row-start-1 grid place-items-center text-center">
          {children}
        </span>
      ) : null}
    </span>
  );
}
