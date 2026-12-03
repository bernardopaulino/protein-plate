import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { BottomNav, SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { ENABLED_LOCALES, HTML_LANG, routing, type Locale } from "@/i18n/routing";
import { ogImage } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { bricolage, figtree } from "../fonts";

export function generateStaticParams() {
  return ENABLED_LOCALES.map((locale) => ({ locale }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: requested } = await params;
  // dynamicParams = false: only enabled locales get here; the check narrows the type
  const locale: Locale = hasLocale(ENABLED_LOCALES, requested) ? requested : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    // URLs absolutos no canonical e no Open Graph (o Lighthouse recusa canonicals relativos)
    metadataBase: new URL(SITE_URL),
    title: { default: t("title"), template: t("titleTemplate") },
    description: t("description"),
    applicationName: "Protein Plate",
    manifest: "/manifest.webmanifest",
    icons: { icon: "/icon.svg", apple: "/icon.svg" },
    // As páginas públicas trazem o seu Open Graph (src/lib/seo.ts); este é o de reserva
    openGraph: {
      type: "website",
      siteName: "Protein Plate",
      locale: locale === "en" ? "en_US" : "pt_PT",
      images: [ogImage(locale, t("ogAlt"))],
    },
    twitter: { card: "summary_large_image", images: [ogImage(locale, t("ogAlt")).url] },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#12110f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(ENABLED_LOCALES, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "nav" });

  return (
    <html lang={HTML_LANG[locale]} className={`${bricolage.variable} ${figtree.variable}`}>
      <body className="min-h-dvh">
        <a
          href="#conteudo"
          className="sr-only z-50 rounded-full bg-primary px-4 py-2 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t("skip")}
        </a>
        <NextIntlClientProvider>
          <SiteHeader />
          <main
            id="conteudo"
            tabIndex={-1}
            className="app-container min-h-[85dvh] pt-6 outline-none lg:pt-8"
          >
            {children}
          </main>
          <SiteFooter />
          <BottomNav />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
