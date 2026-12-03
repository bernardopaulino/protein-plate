import type { Metadata } from "next";
import { ENABLED_LOCALES, HTML_LANG, type Locale } from "@/i18n/routing";
import { SITE_URL } from "./site";

/** The Open Graph locale code for each locale. */
const OG_LOCALE: Record<Locale, string> = { pt: "pt_PT", en: "en_US" };

/** The public path in a locale: Portuguese without a prefix, English under /en. */
export function localizedPath(path: string, locale: Locale): string {
  const clean = path === "/" ? "" : path;
  if (locale === "pt") return clean || "/";
  return `/en${clean}`;
}

/** The absolute URL (canonical, hreflang, sitemap, JSON-LD). The home page has no trailing "/". */
export function absoluteUrl(path: string, locale: Locale): string {
  const localized = localizedPath(path, locale);
  return localized === "/" ? SITE_URL : `${SITE_URL}${localized}`;
}

/**
 * canonical + hreflang for a public page: each locale points to itself and to the other, and
 * x-default is Portuguese (the unprefixed URL).
 */
export function alternatesFor(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  return {
    canonical: absoluteUrl(path, locale),
    languages: {
      ...Object.fromEntries(ENABLED_LOCALES.map((l) => [HTML_LANG[l], absoluteUrl(path, l)])),
      "x-default": absoluteUrl(path, "pt"),
    },
  };
}

/** The share image (1200 × 630) for each locale, in public/og. */
export function ogImage(locale: Locale, alt: string) {
  return { url: `${SITE_URL}/og/${locale}.png`, width: 1200, height: 630, alt };
}

/**
 * Metadata for a public page: title, description, canonical and hreflang, Open Graph and Twitter
 * in the page's locale. `index: false` for pages that get shared but shouldn't go to Google.
 */
export function pageMetadata(options: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  /** Alt text for the share image. */
  imageAlt: string;
  /** The title already has the app name (home page): skips the "%s · Protein Plate" template. */
  absoluteTitle?: boolean;
  type?: "website" | "article";
  index?: boolean;
}): Metadata {
  const { locale, path, title, description } = options;
  const url = absoluteUrl(path, locale);
  const image = ogImage(locale, options.imageAlt);
  return {
    title: options.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: alternatesFor(path, locale),
    openGraph: {
      type: options.type ?? "website",
      siteName: "Protein Plate",
      url,
      title,
      description,
      locale: OG_LOCALE[locale],
      alternateLocale: ENABLED_LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
    ...(options.index === false ? { robots: { index: false, follow: true } } : {}),
  };
}
