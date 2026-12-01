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
 * A cena do prato (dentro de um <Canvas> do @react-three/fiber, com frameloop="demand"): o prato,
 * o anel da meta na borda e as peças dos alimentos. Sem dependências do Next: só React, three e o
 * domínio. Nada anda sozinho; cada animação pede os frames de que precisa (invalidate) e para.
 */

export interface PlateSceneProps {
  pieces: readonly PlatePiece[];
  modelUrl: (foodId: string) => string;
  library: ModelLibrary;
  colors: PlateColors;
  ease: Easing;
  /** Proteína do dia sobre a meta (0 a 1). */
  progress: number;
  reached: boolean;
  /** false com prefers-reduced-motion: tudo aparece logo no sítio. */
  motion: boolean;
  /** As peças do primeiro desenho também caem (página inicial); senão só as novas. */
  dropInitial?: boolean;
  showRing?: boolean;
  /** Cores das fatias (uma por refeição, pela ordem dos setores da disposição). */
  sectorColors?: readonly string[];
  /** A fatia em foco (as outras esbatem-se); null = todas acesas. */
  activeSector?: number | null;
  view?: PlateView;
  /** A vista muda com a curva da app (a página inicial gira a roda); senão, logo (arrastar). */
  smoothView?: boolean;
  /** Raio (em unidades do prato) que a câmara enquadra. */
  frame?: number;
  /** Inclinação da câmara: 0 = de lado, π/2 = de cima. */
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
        // Sem o modelo (rede), a peça não aparece; o resto do prato continua
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [urls, templates, library]);

  // As peças que já estavam no primeiro desenho completo não caem (exceto na página inicial)
  // (estado derivado no render: decide-se uma vez, quando os modelos chegam pela primeira vez)
  const [settled, setSettled] = useState<ReadonlySet<string> | null>(null);
  if (!settled && ready) setSettled(new Set(dropInitial ? [] : pieces.map((p) => p.key)));

  useEffect(() => {
    if (ready && settled) {
      invalidate();
      onReady?.();
    }
  }, [ready, settled, invalidate, onReady]);

  // Quantas peças estão a mexer-se (para o data-animating do wrapper e para os testes)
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

  // Luz branca quente (um toque do --accent), igual nos dois temas: a comida tem as cores dela; o
  // chão reflete o --bg (no escuro, sombras mais fundas)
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
