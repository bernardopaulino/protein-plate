"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/**
 * Screens in focus mode: the welcome form shows only the logo and the language switch, without the
 * navigation or the footer (nothing to leave it for before the plan exists).
 */
const FOCUS_PATHS = ["/comecar"];

export function useFocusMode(): boolean {
  return FOCUS_PATHS.includes(usePathname());
}

/** App screens that fill the phone from the top: no site header there, and no footer anywhere. */
const APP_SCREENS = ["/o-meu-dia"];

/** Hides the site header on phones in the app screens (from md up it holds the navigation). */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const inApp = APP_SCREENS.includes(usePathname());
  return (
    <header
      className={cn("sticky top-0 z-40 border-b border-border/80 bg-bg", inApp && "max-md:hidden")}
    >
      {children}
    </header>
  );
}

/** The site footer: not in focus mode nor in the app screens. */
export function FooterFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return useFocusMode() || APP_SCREENS.includes(pathname) ? null : children;
}

/** Renders its children except in focus mode. */
export function HiddenInFocusMode({ children }: { children: ReactNode }) {
  return useFocusMode() ? null : children;
}
