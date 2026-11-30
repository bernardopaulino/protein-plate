import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { formatProtein } from "@/domain/protein";
import { RecipeDetail } from "@/features/recipes/recipe-detail";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { absoluteUrl, ogImage } from "@/lib/seo";
import { getDb } from "@/server/db/client";
import { getRecipe } from "@/server/recipes/queries";

// Dinâmica, mas sem nada da pessoa: o Worker acrescenta cache pública longa (receitas imutáveis)
export const dynamic = "force-dynamic";

const RECIPE_ID = /^[0-9a-zA-Z]{6,20}$/;

const loadRecipe = cache(async (id: string) =>
  RECIPE_ID.test(id) ? getRecipe(getDb(), id) : null,
);

type Params = Promise<{ locale: Locale; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  const recipe = await loadRecipe(id);
  if (!recipe) return {};
  const t = await getTranslations({ locale, namespace: "recipes.detail" });
  const protein = formatProtein(recipe.proteinPerServingG, HTML_LANG[locale]);
  const description = `${protein} g ${t("perServing")} · ${t("time", { minutes: recipe.prepMinutes })}. ${recipe.summary}`;
  return {
    title: recipe.title,
    description,
    // Receitas geradas por IA, sem curadoria: partilham-se, mas não vão para o Google
    robots: { index: false, follow: true },
    openGraph: {
      type: "article",
      title: recipe.title,
      description,
      url: absoluteUrl(`/receitas/${recipe.id}`, locale),
      images: [ogImage(locale, recipe.title)],
    },
    twitter: { card: "summary_large_image", title: recipe.title, description },
  };
}

export default async function RecipePage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const recipe = await loadRecipe(id);
  if (!recipe) notFound();

  return <RecipeDetail recipe={recipe} locale={locale} />;
}
