import { defineRouting } from "next-intl/routing";

/** Routed locales: Portuguese without a prefix, English under /en (translations in v1.1). */
export const routing = defineRouting({
  locales: ["pt", "en"],
  defaultLocale: "pt",
  localePrefix: "as-needed",
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];

/** Published locales: Portuguese without a prefix and English under /en (since 2026-11-05). */
export const ENABLED_LOCALES: readonly Locale[] = ["pt", "en"];

/** The lang attribute for each locale (European Portuguese). */
export const HTML_LANG: Record<Locale, string> = { pt: "pt-PT", en: "en" };
