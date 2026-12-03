/**
 * The plate view (no three: page components import this without pulling in the 3D chunk).
 */
export interface PlateView {
  /** Plate rotation around the vertical axis (radians). */
  yaw: number;
  /** Extra camera tilt (radians; 0 = the default view). */
  pitch: number;
}

export const DEFAULT_VIEW: PlateView = { yaw: 0, pitch: 0 };
