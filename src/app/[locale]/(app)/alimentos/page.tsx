import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExploreSwitch } from "@/components/layout/explore-switch";
import { CatalogBrowser } from "@/features/catalog/catalog-browser";
import { ALL_IMAGE, catalogItems, catalogSections } from "@/features/catalog/catalog-index";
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
  const t = await getTranslations("catalog");
  const common = await getTranslations("common");
  const tc = await getTranslations("categories");
  const tf = await getTranslations("onboarding.foods");
  // The browser only gets the catalog index (names, portion, protein, filters), already translated
  const items = catalogItems(locale, (c) => tc(c));
  const sections = catalogSections(
    (s) => tf(`sections.${s}`),
    (s) => tf(`subgroups.${s}`),
  );
  return (
    <div className="pb-8">
      <ExploreSwitch current="foods" />
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>
      <div className="mt-6">
        <CatalogBrowser
          items={items}
          sections={sections}
          allImage={ALL_IMAGE}
          basePath={getPathname({ locale, href: "/alimentos" })}
        />
      </div>
      <p className="mt-8 text-sm text-muted">{common("sourceReference")}</p>
    </div>
  );
}
