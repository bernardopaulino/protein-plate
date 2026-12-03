import { useEffect, useMemo } from "react";
import { BoxGeometry, Color, DoubleSide, LatheGeometry, RingGeometry, Vector2 } from "three";
import { PLATE_TOP, RIM_TOP } from "./dimensions";

/** The plate: a flat floor, a short rise and the flat rim where the ring lives. */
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

/** Inner (the hub, unpainted) and outer radius of the slices, within the plate floor. */
const SECTOR_INNER = 0.14;
const SECTOR_OUTER = 0.8;

/**
 * The Wheel's slices on the plate floor: each layout sector tinted with its meal's color (mixed
 * with the plate's, so the food still reads) and plate-colored spokes between them. Sectors follow
 * src/domain/plate-layout.ts: the first starts at the top (−z) and they go clockwise seen from
 * above.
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
        // The XY plane laid flat (−π/2 rotation on x) flips the angle direction:
        // local θ = −φ on the plate
        return new RingGeometry(SECTOR_INNER, SECTOR_OUTER, 40, 1, -(start + span), span);
      }),
    [colors, span],
  );
  // Isolate and dim: the focused slice gets the meal color, the others turn almost plate-colored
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
          {/* Unlit, like the ring: the color stays the token's (lighting grayed it out) */}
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
