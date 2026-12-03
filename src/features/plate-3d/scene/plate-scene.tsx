import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Color, type Object3D } from "three";
import type { PlatePiece } from "@/domain/plate-layout";
import type { Easing } from "@/lib/easing";
import { DEFAULT_VIEW, type PlateView } from "../view";
import { CameraRig } from "./camera-rig";
import { GoalRing } from "./goal-ring";
import type { ModelLibrary } from "./model-library";
import { Piece } from "./piece";
import { Plate, SectorTints } from "./plate-mesh";
import { SpinGroup } from "./spin-group";
import type { PlateColors } from "./theme";

/**
 * The plate scene (inside an @react-three/fiber <Canvas>, with frameloop="demand"): the plate, the
 * goal ring on the rim and the food pieces. No Next dependencies: only React, three and the domain.
 * Nothing runs on its own; each animation requests the frames it needs (invalidate) and stops.
 */

export interface PlateSceneProps {
  pieces: readonly PlatePiece[];
  modelUrl: (foodId: string) => string;
  library: ModelLibrary;
  colors: PlateColors;
  ease: Easing;
  /** The day's protein over the goal (0 to 1). */
  progress: number;
  reached: boolean;
  /** false with prefers-reduced-motion: everything appears in place at once. */
  motion: boolean;
  /** Pieces in the first draw drop too (home page); otherwise only new ones do. */
  dropInitial?: boolean;
  showRing?: boolean;
  /** Slice colors (one per meal, in layout sector order). */
  sectorColors?: readonly string[];
  /** The focused slice (the others dim); null = all lit. */
  activeSector?: number | null;
  view?: PlateView;
  /**
   * The view changes with the app's curve (the home page turns the wheel); otherwise instantly
   * (dragging).
   */
  smoothView?: boolean;
  /** Radius (in plate units) the camera frames. */
  frame?: number;
  /** Camera tilt: 0 = side on, π/2 = top down. */
  elevation?: number;
  onReady?: () => void;
  onAnimatingChange?: (animating: boolean) => void;
}

export function PlateScene({
  pieces,
  modelUrl,
  library,
  colors,
  ease,
  progress,
  reached,
  motion,
  dropInitial = false,
  showRing = true,
  sectorColors = [],
  activeSector = null,
  view = DEFAULT_VIEW,
  smoothView = false,
  frame = 1.02,
  elevation = 0.95,
  onReady,
  onAnimatingChange,
}: PlateSceneProps) {
  const invalidate = useThree((s) => s.invalidate);
  const urls = useMemo(
    () => [...new Set(pieces.map((p) => modelUrl(p.foodId)))],
    [pieces, modelUrl],
  );
  const [templates, setTemplates] = useState<ReadonlyMap<string, Object3D>>(new Map());
  const ready = urls.every((url) => templates.has(url));

  useEffect(() => {
    let alive = true;
    for (const url of urls) {
      if (templates.has(url)) continue;
      library
        .load(url)
        .then((model) => {
          if (alive) setTemplates((current) => new Map(current).set(url, model));
        })
        // Without the model (network), the piece doesn't show; the rest of the plate carries on
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [urls, templates, library]);

  // Pieces already in the first complete draw don't drop (except on the home page)
  // (state derived during render: decided once, when the models first arrive)
  const [settled, setSettled] = useState<ReadonlySet<string> | null>(null);
  if (!settled && ready) setSettled(new Set(dropInitial ? [] : pieces.map((p) => p.key)));

  useEffect(() => {
    if (ready && settled) {
      invalidate();
      onReady?.();
    }
  }, [ready, settled, invalidate, onReady]);

  // How many pieces are moving (for the wrapper's data-animating and for the tests)
  const moving = useRef(0);
  const report = useRef(onAnimatingChange);
  useEffect(() => {
    report.current = onAnimatingChange;
  }, [onAnimatingChange]);
  const animation = useMemo(
    () => ({
      start: () => {
        if (moving.current++ === 0) report.current?.(true);
      },
      end: () => {
        if (--moving.current === 0) report.current?.(false);
      },
    }),
    [],
  );

  // Warm white light (a touch of --accent), the same in both themes: the food keeps its own colors;
  // the ground reflects --bg (deeper shadows in dark mode)
  const light = useMemo(
    () => "#" + new Color("#ffffff").lerp(new Color(colors.accent), 0.12).getHexString(),
    [colors.accent],
  );

  return (
    <>
      <CameraRig frame={frame} elevation={elevation + view.pitch} />
      <hemisphereLight args={[light, colors.ground, 1.9]} />
      <directionalLight position={[-2.5, 5, 3]} intensity={2.2} color={light} />
      <SpinGroup yaw={view.yaw} smooth={smoothView && motion} ease={ease}>
        <Plate color={colors.plate} />
        {sectorColors.length > 1 ? (
          <SectorTints colors={sectorColors} plate={colors.plate} active={activeSector} />
        ) : null}
        {showRing ? (
          <GoalRing
            progress={progress}
            reached={reached}
            colors={colors}
            motion={motion}
            ease={ease}
          />
        ) : null}
        {settled
          ? pieces.map((piece) => {
              const template = templates.get(modelUrl(piece.foodId));
              return template ? (
                <Piece
                  key={piece.key}
                  piece={piece}
                  template={template}
                  dropIn={motion && !settled.has(piece.key)}
                  motion={motion}
                  ease={ease}
                  animation={animation}
                />
              ) : null;
            })
          : null}
      </SpinGroup>
    </>
  );
}
