import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { DoubleSide, RingGeometry } from "three";
import type { Easing } from "@/lib/easing";
import { RIM_TOP } from "./dimensions";
import type { PlateColors } from "./theme";

const RING_MS = 250;
const RING_SEGMENTS = 160;

/**
 * The day's progress (DayTotal) in 3D: the rim band is the track (--track; --accent once the goal is
 * reached, only as background, as in 2D) and the ring fills in --primary, clockwise from the top.
 * Unlit materials: the colors match the tokens exactly.
 */
export function GoalRing({
  progress,
  reached,
  colors,
  motion,
  ease,
}: {
  progress: number;
  reached: boolean;
  colors: PlateColors;
  motion: boolean;
  ease: Easing;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const band = useMemo(() => new RingGeometry(0.885, 0.995, RING_SEGMENTS), []);
  const fill = useMemo(
    () => new RingGeometry(0.905, 0.975, RING_SEGMENTS, 1, Math.PI / 2, Math.PI * 2),
    [],
  );
  useEffect(
    () => () => {
      band.dispose();
      fill.dispose();
    },
    [band, fill],
  );

  const target = Math.max(0, Math.min(1, progress));
  const shown = useRef(motion ? 0 : target);
  const tween = useRef<{ from: number; start: number | null } | null>(null);

  const apply = (value: number) => {
    shown.current = value;
    // Each segment is 2 triangles (6 indices), in angle order
    fill.setDrawRange(0, Math.round(value * RING_SEGMENTS) * 6);
  };

  useLayoutEffect(() => {
    if (!motion) {
      tween.current = null;
      apply(target);
    } else {
      tween.current = { from: shown.current, start: null };
    }
    invalidate();
    // apply only touches the memoized geometry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, motion, invalidate]);

  useFrame(() => {
    const t = tween.current;
    if (!t) return;
    const now = performance.now();
    t.start ??= now;
    const k = Math.min(1, (now - t.start) / RING_MS);
    apply(t.from + (target - t.from) * ease(k));
    if (k < 1) invalidate();
    else tween.current = null;
  });

  return (
    // Lying on the rim; the -1 on x flips the direction to clockwise
    <group position-y={RIM_TOP + 0.001} rotation-x={-Math.PI / 2} scale={[-1, 1, 1]}>
      <mesh geometry={band}>
        <meshBasicMaterial
          color={reached ? colors.accent : colors.track}
          side={DoubleSide}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      <mesh geometry={fill} position-z={0.002}>
        <meshBasicMaterial
          color={colors.primary}
          side={DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
}
