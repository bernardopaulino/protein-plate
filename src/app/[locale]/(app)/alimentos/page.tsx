import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CatalogBrowser } from "@/features/catalog/catalog-browser";
import { catalogItems, catalogSections } from "@/features/catalog/catalog-index";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo" });
  return pageMetadata({
    locale,
    path: "/alimentos",
    title: t("catalogTitle"),
    description: t("catalogDescription"),
    imageAlt: t("catalogTitle"),
  });
}

export default async function FoodsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const common = await getTranslations("common");
  const tf = await getTranslations("onboarding.foods");
  // The browser only gets the catalog index (names, portion, protein, groups), already translated
  const items = catalogItems(locale);
  const sections = catalogSections(
    (s) => tf(`sections.${s}`),
    (s) => tf(`subgroups.${s}`),
  );
  return (
    <CatalogBrowser
      items={items}
      sections={sections}
      basePath={getPathname({ locale, href: "/alimentos" })}
      note={common("sourceReference")}
    />
  );
}
