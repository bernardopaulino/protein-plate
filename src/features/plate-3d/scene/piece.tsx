import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Group, Object3D } from "three";
import type { PlatePiece } from "@/domain/plate-layout";
import type { Easing } from "@/lib/easing";
import { PLATE_TOP } from "./dimensions";

/** Duration of a new piece's drop and of a move (between 250 and 350 ms). */
export const DROP_MS = 300;
const DROP_HEIGHT = 0.45;

interface Pose {
  x: number;
  y: number;
  z: number;
  s: number;
}

/** A piece: drops onto the plate when new and moves with the same curve when its sector settles. */
export function Piece({
  piece,
  template,
  dropIn,
  motion,
  ease,
  animation,
}: {
  piece: PlatePiece;
  template: Object3D;
  dropIn: boolean;
  motion: boolean;
  ease: Easing;
  animation: { start: () => void; end: () => void };
}) {
  const invalidate = useThree((s) => s.invalidate);
  const group = useRef<Group>(null);
  // Clones share the model's geometry and materials (freed by the ModelLibrary)
  const object = useMemo(() => template.clone(true), [template]);
  const tween = useRef<{ from: Pose; to: Pose; start: number | null } | null>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const node = group.current;
    if (!node) return;
    const to: Pose = { x: piece.x, y: PLATE_TOP, z: piece.z, s: piece.radius };
    const from: Pose | null = first.current
      ? dropIn
        ? { ...to, y: PLATE_TOP + DROP_HEIGHT, s: to.s * 0.85 }
        : null
      : motion
        ? { x: node.position.x, y: node.position.y, z: node.position.z, s: node.scale.x }
        : null;
    first.current = false;
    if (from) {
      if (!tween.current) animation.start();
      tween.current = { from, to, start: null };
      setPose(node, from);
    } else {
      if (tween.current) animation.end();
      tween.current = null;
      setPose(node, to);
    }
    invalidate();
    // The drop is decided only on mount; after that, only the pose changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piece.x, piece.z, piece.radius]);

  useEffect(
    () => () => {
      if (tween.current) animation.end();
    },
    [animation],
  );

  useFrame(() => {
    const t = tween.current;
    const node = group.current;
    if (!t || !node) return;
    const now = performance.now();
    t.start ??= now;
    const k = Math.min(1, (now - t.start) / DROP_MS);
    const e = ease(k);
    setPose(node, {
      x: t.from.x + (t.to.x - t.from.x) * e,
      y: t.from.y + (t.to.y - t.from.y) * e,
      z: t.from.z + (t.to.z - t.from.z) * e,
      s: t.from.s + (t.to.s - t.from.s) * e,
    });
    if (k < 1) {
      invalidate();
    } else {
      tween.current = null;
      animation.end();
    }
  });

  return (
    <group ref={group} rotation-y={piece.rotation}>
      <primitive object={object} />
    </group>
  );
}

function setPose(node: Group, pose: Pose) {
  node.position.set(pose.x, pose.y, pose.z);
  node.scale.setScalar(pose.s);
}
