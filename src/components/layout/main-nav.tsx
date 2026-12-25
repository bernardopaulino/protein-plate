"use client";

import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { SectorGlyph } from "@/components/wheel/sector-glyph";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { useSignedIn } from "./signed-in";

/**
 * The two places of the app, only for who is signed in: for a visitor, each one was a way to
 * /entrar. Neither is prefetched, because the hint that shows them on the public pages may outlive
 * the session.
 */
const ITEMS = [
  { href: "/refeicoes", key: "meals" },
  { href: "/conta", key: "profile" },
] as const;

/**
 * Navigation, in the site header. On phones the app screens don't have it ("Refeições" links to
 * "Perfil" and each screen goes back to it); there, a public page only shows the way to the meals.
 * A visitor has "Entrar" in the same place.
 */
export function TopNav() {
  const t = useTranslations("nav");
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
    <nav aria-label={t("label")}>
      <ul className="flex items-center gap-1">
        {ITEMS.map(({ href, key }, index) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className={cn(index > 0 && "max-md:hidden")}>
              <Link
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group inline-flex min-h-11 items-center gap-2 rounded-control px-2 font-semibold text-muted transition-colors duration-200 hover:text-text max-md:text-sm max-md:text-text sm:px-3.5",
                  active && "text-text",
                )}
              >
                <SectorGlyph
                  parts={ITEMS.length}
                  filled={[index]}
                  className={cn(
                    "size-4 transition-opacity duration-300 ease-out max-md:hidden",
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
