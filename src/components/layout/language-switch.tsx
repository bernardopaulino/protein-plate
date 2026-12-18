"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/**
 * Language switch: the same page in the other language (Portuguese without a prefix, English under
 * /en). A real link (Google and screen readers see the hreflang). Without the page's query string:
 * useSearchParams would force static pages to render on the client.
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("lang");
  const locale = useLocale();
  const other: Locale = locale === "pt" ? "en" : "pt";
  const pathname = usePathname();

  return (
    <Link
      href={pathname}
      locale={other}
      hrefLang={HTML_LANG[other]}
      lang={HTML_LANG[other]}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-control border border-border px-3 text-sm font-semibold text-muted transition-colors duration-200 hover:border-primary/50 hover:text-text",
        className,
      )}
    >
      <Languages aria-hidden className="size-4" />
      {t("switch")}
    </Link>
  );
}
