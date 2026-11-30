import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { RecipeLibrary } from "@/features/recipes/recipe-library";
import { RecipeStarts } from "@/features/recipes/recipe-starts";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import {
  RECIPE_HISTORY_MAX,
  listRecentRecipes,
  listSavedRecipes,
} from "@/server/services/user-recipes";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "recipes" });
  return { title: t("title"), description: t("lead"), robots: { index: false } };
}

/**
 * Receitas (ecrã 10): duas entradas claras no topo ("Uma receita" e "O dia todo") e, por baixo, o
 * livro de receitas (guardadas e recentes, filtráveis por refeição).
 */
export default async function RecipesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { session } = await requireProfile(locale, "/receitas");
  const db = getDb();
  const [recent, saved] = await Promise.all([
    listRecentRecipes(db, session.user.id, RECIPE_HISTORY_MAX),
    listSavedRecipes(db, session.user.id),
  ]);
  const t = await getTranslations("recipes");

  return (
    <div className="pb-8">
      <h1 className="text-2xl font-extrabold lg:text-3xl">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>

      <RecipeStarts />

      <RecipeLibrary recent={recent} saved={saved.map(({ savedAt: _savedAt, ...r }) => r)} />
    </div>
  );
}
