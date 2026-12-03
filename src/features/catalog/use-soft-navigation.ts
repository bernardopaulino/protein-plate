"use client";

import { useRouter } from "next/navigation";
import { useRef, type MouseEvent, type SyntheticEvent } from "react";

/**
 * Client-side navigation for the card links, with a single handler for the whole list: a Next
 * Link per card meant 168 components to hydrate and prefetch as they entered the screen. Here the
 * food is prefetched when the mouse hovers, a finger touches or the keyboard focuses the card.
 * Modified clicks (open in a new tab) are left to the browser.
 */
export function useSoftNavigation() {
  const router = useRouter();
  const prefetched = useRef(new Set<string>());
  const linkOf = (e: SyntheticEvent) =>
    e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-soft-nav]") : null;
  const prefetch = (e: SyntheticEvent) => {
    const href = linkOf(e)?.getAttribute("href");
    if (!href || prefetched.current.has(href)) return;
    prefetched.current.add(href);
    router.prefetch(href);
  };
  const onClick = (e: MouseEvent) => {
    const href = linkOf(e)?.getAttribute("href");
    if (!href || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(href);
  };
  return { onClick, onPointerOver: prefetch, onTouchStart: prefetch, onFocus: prefetch };
}
