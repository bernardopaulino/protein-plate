import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Group } from "three";
import type { Easing } from "@/lib/easing";

const SPIN_MS = 850;

/** Turns the plate to the requested rotation, along the shortest path and with the app's curve. */
export function SpinGroup({
  yaw,
  smooth,
  ease,
  children,
}: {
  yaw: number;
  smooth: boolean;
  ease: Easing;
  children: ReactNode;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const group = useRef<Group>(null);
  const tween = useRef<{ from: number; to: number; start: number | null } | null>(null);

  useLayoutEffect(() => {
    const node = group.current;
    if (!node) return;
    if (!smooth) {
      tween.current = null;
      node.rotation.y = yaw;
    } else {
      const from = node.rotation.y;
      // The shortest path to the same angle (the wheel never makes full turns)
      const turn = Math.PI * 2;
      const to = from + ((((yaw - from) % turn) + turn * 1.5) % turn) - turn / 2;
      tween.current = { from, to, start: null };
    }
    invalidate();
  }, [yaw, smooth, invalidate]);

  useFrame(() => {
    const t = tween.current;
    const node = group.current;
    if (!t || !node) return;
    const now = performance.now();
    t.start ??= now;
    const k = Math.min(1, (now - t.start) / SPIN_MS);
    node.rotation.y = t.from + (t.to - t.from) * ease(k);
    if (k < 1) invalidate();
    else tween.current = null;
  });

  return <group ref={group}>{children}</group>;
}
