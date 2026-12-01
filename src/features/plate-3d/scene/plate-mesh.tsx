import { useEffect, useMemo } from "react";
import { BoxGeometry, Color, DoubleSide, LatheGeometry, RingGeometry, Vector2 } from "three";
import { PLATE_TOP, RIM_TOP } from "./dimensions";

/** O prato: fundo plano, uma subida curta e a aba plana onde vive o anel. */
export function Plate({ color }: { color: string }) {
  const geometry = useMemo(
    () =>
      new LatheGeometry(
        [
          [0, -0.04],
          [0.7, -0.04],
          [0.98, 0.0],
          [1.0, 0.035],
          [1.0, RIM_TOP],
          [0.88, RIM_TOP],
          [0.84, PLATE_TOP + 0.01],
          [0.82, PLATE_TOP],
          [0, PLATE_TOP],
        ].map(([x, y]) => new Vector2(x, y)),
        96,
      ),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} roughness={0.85} side={DoubleSide} />
    </mesh>
  );
}

/** Raio interior (o cubo, sem tinta) e exterior das fatias, dentro do fundo do prato. */
const SECTOR_INNER = 0.14;
const SECTOR_OUTER = 0.8;

/**
 * As fatias da Roda no fundo do prato: cada setor da disposição tingido com a cor da sua refeição
 * (misturada com a do prato, para a comida continuar a ler-se) e raios da cor do prato entre eles.
 * Os setores seguem src/domain/plate-layout.ts: o primeiro começa no topo (−z) e seguem no sentido
 * dos ponteiros do relógio vistos de cima.
 */
export function SectorTints({
  colors,
  plate,
  active,
}: {
  colors: readonly string[];
  plate: string;
  active: number | null;
}) {
  const span = (Math.PI * 2) / colors.length;
  const geometries = useMemo(
    () =>
      colors.map((_, i) => {
        const start = -Math.PI / 2 + i * span;
        // O plano XY deitado (rotação −π/2 em x) troca o sentido dos ângulos: θ local = −φ no prato
        return new RingGeometry(SECTOR_INNER, SECTOR_OUTER, 40, 1, -(start + span), span);
      }),
    [colors, span],
  );
  // Isolar e esbater: a fatia em foco ganha a cor da refeição, as outras ficam quase da cor do prato
  const parts = useMemo(() => {
    const base = new Color(plate);
    return geometries.map((geometry, i) => {
      const amount = active === null ? 0.92 : i === active ? 1 : 0.22;
      return {
        geometry,
        color: "#" + base.clone().lerp(new Color(colors[i]!), amount).getHexString(),
      };
    });
  }, [geometries, colors, plate, active]);
  const spoke = useMemo(
    () => new BoxGeometry(SECTOR_OUTER - SECTOR_INNER + 0.02, 0.008, 0.075),
    [],
  );
  useEffect(
    () => () => {
      for (const geometry of geometries) geometry.dispose();
    },
    [geometries],
  );
  useEffect(() => () => spoke.dispose(), [spoke]);
  const middle = (SECTOR_INNER + SECTOR_OUTER) / 2;

  return (
    <group position-y={PLATE_TOP + 0.002}>
      {parts.map((part, i) => (
        <mesh key={i} geometry={part.geometry} rotation-x={-Math.PI / 2}>
          {/* Sem luz, como o anel: a cor fica a do token (a luz acinzentava-a) */}
          <meshBasicMaterial color={part.color} />
        </mesh>
      ))}
      {colors.map((_, i) => {
        const angle = -Math.PI / 2 + i * span;
        return (
          <mesh
            key={`spoke-${i}`}
            geometry={spoke}
            position={[Math.cos(angle) * middle, 0.002, Math.sin(angle) * middle]}
            rotation-y={-angle}
          >
            <meshBasicMaterial color={plate} />
          </mesh>
        );
      })}
    </group>
  );
}
