import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isDemoUser } from "@/domain/demo";
import { DemoBanner } from "@/features/account/demo-banner";
import { RecipeGenerator } from "@/features/recipes/recipe-generator";
import { RecipeLibrary } from "@/features/recipes/recipe-library";
import { recipeStart } from "@/features/recipes/recipe-start";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { getEnv } from "@/server/env";
import { recipeQuota, usageCount } from "@/server/services/quota";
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
  return { title: t("title"), robots: { index: false } };
}

/** Recipes on one screen: generate one (or the whole day) and, below, the person's own recipes. */
export default async function RecipesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const { session, profile } = await requireProfile(locale, "/receitas");
  const db = getDb();
  // How many new recipes can still be generated today (same key as the server-side quota)
  const quota = await recipeQuota(
    getEnv(),
    session.user.id,
    (await headers()).get("cf-connecting-ip"),
  );
  const [recent, saved, used] = await Promise.all([
    listRecentRecipes(db, session.user.id, RECIPE_HISTORY_MAX),
    listSavedRecipes(db, session.user.id),
    usageCount(db, quota.key),
  ]);
  const start = recipeStart(query);

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-6 pb-24 md:pb-12 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:items-start xl:gap-x-20">
      <div className="flex min-w-0 flex-col gap-6">
        {/* A new start ("Gerar outra", "Cozinhar isto") is a new form, not the previous one */}
        <RecipeGenerator
          key={JSON.stringify(start)}
          profile={{
            dailyTargetG: profile.dailyTargetG,
            meals: profile.meals,
            postWorkoutMeal: profile.postWorkoutMeal,
            diet: profile.diet,
            allergies: profile.allergies,
            cookMinutes: profile.cookMinutes,
            equipment: profile.equipment,
          }}
          start={start}
          remaining={Math.max(0, quota.limit - used)}
        />
        {isDemoUser(session.user.id) ? <DemoBanner /> : null}
      </div>
      <RecipeLibrary recent={recent} saved={saved} />
    </div>
  );
}
