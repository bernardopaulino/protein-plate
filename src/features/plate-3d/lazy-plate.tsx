"use client";

import dynamic from "next/dynamic";
import { Component, type ComponentProps, type ReactNode } from "react";

/**
 * The only path to three: the chunk (three + @react-three/fiber + models) is only requested when
 * this component mounts. The caller decides when (after the LCP, after a click or on open).
 */
const Plate3D = dynamic(() => import("./plate-3d"), { ssr: false, loading: () => null });

type Plate3DProps = ComponentProps<typeof Plate3D>;

/**
 * If the 3D fails (WebGL doesn't start, the chunk doesn't arrive), nothing shows and the caller is
 * told (onUnavailable): the page carries on as it would without 3D.
 */
class Plate3DBoundary extends Component<
  { children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError?.();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function LazyPlate3D(props: Plate3DProps) {
  return (
    <Plate3DBoundary onError={props.onUnavailable}>
      <Plate3D {...props} />
    </Plate3DBoundary>
  );
}
