"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { useSignedIn } from "./signed-in";

/**
 * Screens in focus mode: the welcome form shows only the logo and the language switch, without the
 * navigation or the footer (nothing to leave it for before the plan exists).
 */
const FOCUS_PATHS = ["/comecar"];

export function useFocusMode(): boolean {
  return FOCUS_PATHS.includes(usePathname());
}

/**
 * App screens: on phones they fill the screen from the top (`ScreenHero`), without the site header;
 * nowhere do they have the site footer (the language and the legal pages are in "Perfil").
 */
const isAppScreen = (pathname: string) =>
  ["/o-meu-dia", "/receitas", "/conta", "/conta/preferencias"].includes(pathname) ||
  pathname.startsWith("/receitas/");

/** Hides the site header on phones in the app screens (from md up it holds the navigation). */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const inApp = isAppScreen(usePathname());
  return (
    <header
      className={cn("sticky top-0 z-40 border-b border-border/80 bg-bg", inApp && "max-md:hidden")}
    >
      {children}
    </header>
  );
}

/** The site footer: only on the public pages (the welcome form has its own action bar there). */
export function FooterFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  if (isAppScreen(pathname) || FOCUS_PATHS.includes(pathname)) return null;
  return (
    <>
      {children}
      {/* The room the bottom tabs cover */}
      {signedIn ? <div aria-hidden className="h-16 md:hidden" /> : null}
    </>
  );
}

/** Renders its children except in focus mode. */
export function HiddenInFocusMode({ children }: { children: ReactNode }) {
  return useFocusMode() ? null : children;
}
