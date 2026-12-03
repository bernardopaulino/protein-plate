import { useEffect, useState } from "react";

/**
 * Cheap check to decide whether to show the entry point to 3D (the button, the collapsible block):
 * the WebGL 2 API exists and data saver is off. Creates no context.
 */
export function mightUse3D(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return false;
  return "WebGL2RenderingContext" in window;
}

/**
 * Whether 3D is available (no three: this ships in the page's JavaScript). Without WebGL 2 (three
 * only uses 2), with data saver on or outside the browser, no 3D: the page stays as always. Creates
 * a test context (expensive, especially with software WebGL): only right before showing the plate,
 * never on page load (it counted toward Total Blocking Time).
 */
export function canUse3D(): boolean {
  if (!mightUse3D()) return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return false;
    // Release the test context right away (browsers limit how many can be alive)
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Waits for the load to finish and for the LCP, then for an idle moment in the browser. */
export function whenIdleAfterLcp(callback: () => void, timeoutMs = 4000): () => void {
  let cancelled = false;
  let idleHandle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let observer: PerformanceObserver | undefined;
  let loaded = document.readyState === "complete";
  let lcp = false;

  const idle = () => {
    if (cancelled) return;
    if ("requestIdleCallback" in window) {
      idleHandle = window.requestIdleCallback(() => !cancelled && callback(), { timeout: 2000 });
    } else {
      timer = setTimeout(() => !cancelled && callback(), 200);
    }
  };
  const check = () => {
    if (loaded && lcp) {
      observer?.disconnect();
      clearTimeout(fallback);
      idle();
    }
  };
  const onLoad = () => {
    loaded = true;
    check();
  };
  // Browsers without LCP (Safari): load is enough; and never wait longer than timeoutMs for the LCP
  const fallback = setTimeout(() => {
    lcp = true;
    check();
  }, timeoutMs);
  if (
    typeof PerformanceObserver !== "undefined" &&
    PerformanceObserver.supportedEntryTypes?.includes("largest-contentful-paint")
  ) {
    observer = new PerformanceObserver((list) => {
      if (list.getEntries().length > 0) {
        lcp = true;
        check();
      }
    });
    observer.observe({ type: "largest-contentful-paint", buffered: true });
  } else {
    lcp = true;
  }
  if (!loaded) window.addEventListener("load", onLoad, { once: true });
  check();

  return () => {
    cancelled = true;
    observer?.disconnect();
    clearTimeout(fallback);
    clearTimeout(timer);
    if (idleHandle !== undefined) window.cancelIdleCallback(idleHandle);
    window.removeEventListener("load", onLoad);
  };
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** prefers-reduced-motion, live. */
export function useReducedMotion(): boolean {
  // 3D only exists on the client (ssr: false): read it at once, so not even the first piece drops
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia(REDUCED_MOTION).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
