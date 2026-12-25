"use client";

import { CircleUserRound, CookingPot, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { SectorGlyph } from "@/components/wheel/sector-glyph";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { useSignedIn } from "./signed-in";

/**
 * The three tabs, only for who is signed in: for a visitor, each one was a way to /entrar. None is
 * prefetched, because the hint that shows them on the public pages may outlive the session.
 */
const ITEMS = [
  { href: "/o-meu-dia", key: "today", Icon: Sun },
  { href: "/receitas", key: "recipes", Icon: CookingPot },
  { href: "/conta", key: "profile", Icon: CircleUserRound },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Navigation: bottom bar on mobile, top bar on desktop. The three tabs are the three slices of a
 * wheel: the active one lights up its slice. A visitor has "Entrar" in the same place.
 */
export function TopNav() {
  const t = useTranslations("nav");
  const isActive = useActive();
  const pathname = usePathname();
  if (!useSignedIn()) {
    return pathname === "/entrar" ? null : (
      <Link
        href="/entrar"
        prefetch={false}
        className={buttonVariants({ variant: "ghost", size: "sm", className: "px-2 sm:px-3" })}
      >
        {t("signIn")}
      </Link>
    );
  }
  return (
    <nav aria-label={t("label")} className="hidden md:block">
      <ul className="flex items-center gap-1">
        {ITEMS.map(({ href, key }, index) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group inline-flex min-h-11 items-center gap-2 rounded-control px-3.5 font-semibold text-muted transition-colors duration-200 hover:text-text",
                  active && "text-text",
                )}
              >
                <SectorGlyph
                  parts={ITEMS.length}
                  filled={[index]}
                  className={cn(
                    "size-4 transition-opacity duration-300 ease-out",
                    active ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                  )}
                />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Screens with their own bar at the bottom: the welcome form and a recipe ("Pôr no meu dia"). */
const OWN_BOTTOM_BAR = /^\/(comecar|receitas\/[^/]+)$/;

export function BottomNav() {
  const t = useTranslations("nav");
  const isActive = useActive();
  const signedIn = useSignedIn();
  const pathname = usePathname();
  if (!signedIn || OWN_BOTTOM_BAR.test(pathname)) return null;
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-3">
        {ITEMS.map(({ href, key, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted",
                  active && "text-text",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-6", active && "text-primary")}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
