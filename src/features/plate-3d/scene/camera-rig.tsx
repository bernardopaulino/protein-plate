import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";

/** Height of the tallest pieces (in plate units), so the framing doesn't cut them off. */
const PIECE_HEIGHT = 0.25;

/**
 * The camera looks at the plate's center and frames the disc of radius `frame` seen at this tilt
 * (an ellipse: width 2·frame, height 2·frame·sin(tilt) plus the pieces), at any canvas aspect
 * ratio.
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
    // Perspective enlarges the near edge: 5 % margin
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
