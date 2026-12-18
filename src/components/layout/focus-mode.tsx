"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * Screens in focus mode: the welcome form shows only the logo and the language switch, without the
 * navigation or the footer (nothing to leave it for before the plan exists).
 */
const FOCUS_PATHS = ["/comecar"];

export function useFocusMode(): boolean {
  return FOCUS_PATHS.includes(usePathname());
}

/** Renders its children except in focus mode. */
export function HiddenInFocusMode({ children }: { children: ReactNode }) {
  return useFocusMode() ? null : children;
}
