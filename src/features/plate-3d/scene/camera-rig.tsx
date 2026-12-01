import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";

/** Altura das peças mais altas (em unidades do prato), para o enquadramento não as cortar. */
const PIECE_HEIGHT = 0.25;

/**
 * A câmara olha para o centro do prato e enquadra o disco de raio `frame` visto com esta
 * inclinação (uma elipse: largura 2·frame, altura 2·frame·sen(inclinação) mais as peças), em
 * qualquer proporção do canvas.
 */
export function CameraRig({ frame, elevation }: { frame: number; elevation: number }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    if (!("fov" in camera)) return;
    const vertical = (camera.fov * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const halfWidth = frame;
    const halfHeight = frame * Math.sin(elevation) + PIECE_HEIGHT * Math.cos(elevation);
    // A perspetiva aumenta a borda de perto: 5 % de folga
    const distance =
      1.05 *
      Math.max(halfWidth / (Math.tan(vertical / 2) * aspect), halfHeight / Math.tan(vertical / 2));
    camera.position.set(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance);
    camera.lookAt(0, (PIECE_HEIGHT / 2) * Math.cos(elevation), 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, frame, elevation, invalidate]);
  return null;
}
