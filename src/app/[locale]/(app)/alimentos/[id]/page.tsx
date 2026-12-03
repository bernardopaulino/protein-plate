import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FOOD_INDEX, LISTED_FOODS, defaultPortionProtein, foodName } from "@/content/catalog";
import { defaultPortion } from "@/domain/food";
import { formatProtein } from "@/domain/protein";
import { FoodDetail } from "@/features/catalog/food-detail";
import { ENABLED_LOCALES, HTML_LANG, type Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return ENABLED_LOCALES.flatMap((locale) => LISTED_FOODS.map((f) => ({ locale, id: f.id })));
}

type Params = Promise<{ locale: Locale; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  const food = FOOD_INDEX.get(id);
  if (!food || food.role === "pantry") return {};
  const t = await getTranslations({ locale, namespace: "food" });
  const ts = await getTranslations({ locale, namespace: "seo" });
  const portion = defaultPortion(food);
  const description = t("metaDescription", {
    name: foodName(food, locale),
    protein: formatProtein(defaultPortionProtein(food), HTML_LANG[locale]),
    portion: portion.label[locale].toLowerCase(),
  });
  return pageMetadata({
    locale,
    path: `/alimentos/${food.id}`,
    title: ts("foodTitle", { name: foodName(food, locale) }),
    description,
    imageAlt: foodName(food, locale),
    type: "article",
  });
}

export default async function FoodPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const food = FOOD_INDEX.get(id);
  // Pantry items (olive oil, salt, spices) only appear in recipes: no page of their own
  if (!food || food.role === "pantry") notFound();

  return <FoodDetail food={food} locale={locale} />;
}
