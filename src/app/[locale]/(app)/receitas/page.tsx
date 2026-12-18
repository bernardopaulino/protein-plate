import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExploreSwitch } from "@/components/layout/explore-switch";
import { RecipeLibrary } from "@/features/recipes/recipe-library";
import { RecipeStarts } from "@/features/recipes/recipe-starts";
import { isDemoUser } from "@/domain/demo";
import { DemoBanner } from "@/features/account/demo-banner";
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
 * Recipes: two clear entry points at the top ("Uma receita" and "O dia todo") and, below, the
 * recipe book (saved and recent, filterable by meal).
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
      {isDemoUser(session.user.id) ? <DemoBanner /> : null}
      <ExploreSwitch current="recipes" />
      <h1 className="text-2xl font-extrabold lg:text-3xl">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t("lead")}</p>

      <RecipeStarts />

      <RecipeLibrary recent={recent} saved={saved.map(({ savedAt: _savedAt, ...r }) => r)} />
    </div>
  );
}
