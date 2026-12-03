"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { foodModelUrl } from "@/content/food-models.generated";
import type { Meal } from "@/domain/meals";
import { plateLayout, plateSectors, type PlateItem } from "@/domain/plate-layout";
import { roundForDisplay } from "@/domain/protein";
import { cn } from "@/lib/cn";
import { ModelLibrary } from "./scene/model-library";
import { PlateScene } from "./scene/plate-scene";
import { usePlateTheme } from "./scene/theme";
import { useReducedMotion } from "./support";
import type { PlateView } from "./view";

export interface Plate3DProps {
  items: readonly PlateItem[];
  meals: readonly Meal[];
  total: number;
  target: number;
  dropInitial?: boolean;
  showRing?: boolean;
  view?: PlateView;
  /** The view turns with the app's curve (the home page wheel). */
  smoothView?: boolean;
  /** The focused slice (index in meal order); the others dim. */
  activeSector?: number | null;
  /** Radius to frame; "content" frames only the pieces (the detail page viewer). */
  frame?: number | "content";
  elevation?: number;
  className?: string;
  /** WebGL context lost: the caller stops showing the plate. */
  onUnavailable?: () => void;
  /** The models arrived and the plate has drawn (to swap a non-3D version for this one). */
  onReady?: () => void;
}

/**
 * The plate canvas (client only, loaded with next/dynamic). It is decorative (aria-hidden): the
 * HTML GoalProgress is the source of truth and what screen readers read. For the tests, the wrapper
 * exposes how many pieces there are (data-pieces), whether the models have arrived (data-ready) and
 * whether any is moving (data-animating).
 */
export default function Plate3D({
  items,
  meals,
  total,
  target,
  dropInitial,
  showRing,
  view,
  smoothView,
  activeSector,
  frame,
  elevation,
  className,
  onUnavailable,
  onReady: onReadyProp,
}: Plate3DProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const theme = usePlateTheme(wrapper);
  const reducedMotion = useReducedMotion();
  const [library] = useState(() => new ModelLibrary());
  useEffect(() => () => library.dispose(), [library]);

  const layout = useMemo(() => plateLayout(items, meals), [items, meals]);
  const sectorMeals = useMemo(() => plateSectors(items, meals), [items, meals]);
  const sectorColors = useMemo(
    () => (theme ? sectorMeals.map((meal) => theme.meals[meal]) : []),
    [theme, sectorMeals],
  );
  const frameRadius = useMemo(() => {
    if (frame !== "content") return frame;
    const reach = Math.max(0, ...layout.pieces.map((p) => Math.hypot(p.x, p.z) + p.radius));
    return Math.min(1.02, Math.max(0.42, reach * 1.35));
  }, [frame, layout]);
  const [ready, setReady] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [lost, setLost] = useState(false);
  const unavailable = useRef(onUnavailable);
  useEffect(() => {
    unavailable.current = onUnavailable;
  }, [onUnavailable]);

  const readyProp = useRef(onReadyProp);
  useEffect(() => {
    readyProp.current = onReadyProp;
  }, [onReadyProp]);
  const onReady = useCallback(() => {
    setReady(true);
    readyProp.current?.();
  }, []);
  const progress = target > 0 ? total / target : 0;
  // Same rule as GoalProgress: reached when what's left, rounded, is 0
  const reached = target > 0 && roundForDisplay(Math.max(0, target - total)) === 0;

  if (lost) return null;

  return (
    <div
      ref={wrapper}
      aria-hidden
      data-plate-3d=""
      data-pieces={layout.pieces.length}
      data-ready={ready}
      data-animating={animating}
      className={cn("pointer-events-none select-none", className)}
    >
      {theme ? (
        <Canvas
          frameloop="demand"
          flat
          dpr={[1, 2]}
          camera={{ fov: 30, near: 0.1, far: 50 }}
          gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener(
              "webglcontextlost",
              () => {
                setLost(true);
                unavailable.current?.();
              },
              { once: true },
            );
          }}
        >
          <PlateScene
            pieces={layout.pieces}
            modelUrl={foodModelUrl}
            library={library}
            colors={theme.colors}
            ease={theme.ease}
            progress={progress}
            reached={reached}
            motion={!reducedMotion}
            dropInitial={dropInitial}
            showRing={showRing}
            sectorColors={sectorColors}
            activeSector={activeSector}
            view={view}
            smoothView={smoothView}
            frame={frameRadius}
            elevation={elevation}
            onReady={onReady}
            onAnimatingChange={setAnimating}
          />
        </Canvas>
      ) : null}
    </div>
  );
}
